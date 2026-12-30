import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { DomainError } from '../domain/errors/domain.error';
import {
  EventOccurrenceRecord,
  EventRepository,
  EventWithOccurrencesRecord,
} from '../domain/event.repository';
import { CreateEventOccurrenceDto } from './dto/create-event-occurrence.dto';
import { EventOccurrence } from '../domain/entities/event-occurrence.entity';
import { ScheduleClashPolicy } from '../domain/policies/schedule-clash.policy';
import { RateOccurrenceDto } from './dto/rate-occurrence.dto';
import {
  checkRatingWindow,
  RatingRejection,
} from '../domain/policies/rating-window.policy';
import { LoadHistoryRepository } from '../../load-history/load-history.repository';
import { effectiveLoadValue } from '../../load-history/load-history.policy';
import { gradeToValue } from '../../load-history/load-scale';

/**
 * Ergebnis für das Ereignis-Auswahlmenü.
 * Die Ereignisse werden nach ihrem Typ in statische und normale Ereignisse aufgeteilt.
 */
export interface EventSelectionResult {
  staticEvents: { id: string; name: string }[];
  normalEvents: { id: string; name: string }[];
}

/** Ergebnis einer Neubewertung (#203): der jetzt gültige Belastungswert des Ereignisses. */
export interface RatingResult {
  eventId: string;
  value: number;
}

/** Meldungen, wenn ein Termin nicht bewertet werden darf (#203). */
const RATING_REJECTION_MESSAGES: Record<RatingRejection, string> = {
  STATIC: 'Statische Ereignisse können nicht bewertet werden.',
  NOT_ON_DATE: 'Der Termin findet an diesem Datum nicht statt.',
  NOT_ENDED: 'Der Termin ist noch nicht vorbei.',
  WINDOW_CLOSED: 'Die 24 Stunden zum Bewerten sind abgelaufen.',
};

/** Puffer beim Lesen nach dem Speichern: rated_at setzt die Datenbank, deren Uhr abweichen kann. */
const CLOCK_TOLERANCE_MS = 60 * 60 * 1000;

/**
 * Service zur Verwaltung von Ereignissen und ihren Terminen.
 *
 * Koordiniert die Domain-Logik und die Repository-Aufrufe.
 * Die eigentliche Datenbankkommunikation wird an die Repository-Adapter delegiert.
 */
@Injectable()
export class EventsService {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly loadHistory: LoadHistoryRepository,
  ) {}

  /**
   * Fügt einem bestimmten Datum oder Wochentag einen neuen Ereignistermin hinzu.
   *
   * Ablauf:
   * 1. Prüfen, ob das Ereignis existiert.
   * 2. Eine neue Domain-Entity erstellen und validieren.
   * 3. Bereits vorhandene Termine laden.
   * 4. Zeitliche Überschneidungen überprüfen.
   * 5. Den neuen Termin speichern.
   * 6. Beim ersten Termin eines normalen Ereignisses die Schätzung in der Belastungshistorie speichern.
   *    Danach wird nur noch über rateOccurrence bewertet (#203); ein mitgeschickter
   *    loadValue wird dann ignoriert, damit das bestehende Frontend weiter funktioniert.
   */
  async addOccurrence(
    supabase: any,
    userId: string,
    eventId: string,
    dto: CreateEventOccurrenceDto,
  ) {
    // Prüfen, ob das Ereignis in der Datenbank existiert.
    const event = await this.eventRepo.findEventById(
      eventId,
      supabase,
    );

    if (!event) {
      throw new NotFoundException(
        'Ereignis nicht gefunden.',
      );
    }

    // Die neue Domain-Entity erstellen.
    // Dabei werden die übergebenen Daten durch die Domain-Logik validiert.
    let newOccurrence: EventOccurrence;
    try {
      newOccurrence = EventOccurrence.create({
        eventId,
        userId,
        eventType: event.type,
        startTime: dto.startTime,
        endTime: dto.endTime,
        eventDate: dto.eventDate,
        weekday: dto.weekday,
        requestedLoadValue: dto.loadValue,
      });
    } catch (error) {
      // Domain-Validierungsfehler in eine HTTP-Bad-Request-Antwort umwandeln.
      if (error instanceof DomainError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    // Bereits vorhandene Ereignistermine des Benutzers laden.
    const existingOccurrences =
      await this.eventRepo.getOccurrencesByUser(
        userId,
        supabase,
      );

    // Prüfen, ob sich der neue Termin zeitlich mit einem bestehenden Termin überschneidet.
    if (
      ScheduleClashPolicy.hasClash(
        newOccurrence,
        existingOccurrences,
      )
    ) {
      throw new ConflictException(
        'Zu dieser Zeit gibt es bereits ein anderes Ereignis.',
      );
    }

    // Vor dem Speichern prüfen, damit ein Lesefehler keinen halb angelegten Termin hinterlässt.
    // Statische Ereignisse besitzen keinen individuellen Belastungswert.
    const isFirstEstimate =
      event.type !== 'statisch' &&
      newOccurrence.loadValue !== null &&
      !(await this.loadHistory.hasRating(userId, eventId, supabase));

    // Den neuen Ereignistermin in der Datenbank speichern.
    const savedOccurrence = await this.eventRepo.saveOccurrence(
      newOccurrence,
      supabase,
    );

    // Die erste Schätzung in die Belastungshistorie übernehmen.
    if (isFirstEstimate) {
      try {
        await this.loadHistory.append(
          {
            userId,
            eventId,
            occurrenceId: savedOccurrence.id ?? null,
            grade: newOccurrence.loadValue!,
          },
          supabase,
        );
      } catch (error) {
        // Bewusste technische Schuld (DIA #240):
        // Beide Datenbankoperationen werden derzeit ohne gemeinsame Transaktion ausgeführt.
        // Dadurch kann der Termin bereits gespeichert sein, obwohl das Speichern
        // der Belastungshistorie fehlschlägt.
        console.error('[load-history] Erste Bewertung nicht gespeichert:', error);
        throw new InternalServerErrorException(
          'Der Termin wurde gespeichert, die Belastung aber nicht.',
        );
      }
    }

    return savedOccurrence;
  }

  /**
   * Bewertet eine abgeschlossene Terminausführung neu (#203).
   *
   * Ablauf:
   * 1. Belastungsgrad prüfen.
   * 2. Prüfen, ob der Termin existiert und dem Benutzer gehört.
   * 3. Zeitfenster prüfen (Domain-Policy: bis 24 Stunden nach Terminende).
   * 4. Bewertung anhängen und den neuen Belastungswert berechnen.
   */
  async rateOccurrence(
    supabase: any,
    userId: string,
    occurrenceId: string,
    dto: RateOccurrenceDto,
    now: Date = new Date(),
  ): Promise<RatingResult> {
    this.translateDomainErrors(() => gradeToValue(dto.grade));

    const occurrence = await this.eventRepo.findOccurrenceById(
      occurrenceId,
      userId,
      supabase,
    );
    if (!occurrence || occurrence.userId !== userId) {
      throw new NotFoundException('Ereignistermin nicht gefunden.');
    }

    // Anlagezeitpunkt und Ereignistyp kennt nur die Historien-Sicht auf den Termin.
    const history = (
      await this.loadHistory.findOccurrencesByUser(userId, supabase)
    ).find((o) => o.occurrenceId === occurrenceId);
    if (!history) {
      throw new NotFoundException('Ereignistermin nicht gefunden.');
    }

    const window = this.translateDomainErrors(() =>
      checkRatingWindow(
        { ...history, endTime: occurrence.endTime },
        dto.date,
        now,
      ),
    );
    if (!window.ok) {
      throw new BadRequestException(RATING_REJECTION_MESSAGES[window.reason]);
    }

    const { eventId } = occurrence;
    await this.loadHistory.append(
      {
        userId,
        eventId,
        occurrenceId,
        grade: dto.grade,
        occurrenceEnd: window.occurrenceEnd,
      },
      supabase,
    );

    const until = new Date(now.getTime() + CLOCK_TOLERANCE_MS);
    const ratings = await this.loadHistory.findRatingsByUser(
      userId,
      until,
      supabase,
    );
    const value = effectiveLoadValue(
      ratings.filter((r) => r.eventId === eventId),
      until,
    );
    if (value === null) {
      throw new InternalServerErrorException(
        'Die Bewertung wurde gespeichert, der neue Wert konnte aber nicht berechnet werden.',
      );
    }

    return { eventId, value };
  }

  /** Wandelt fachliche Fehler in eine HTTP-Bad-Request-Antwort um. */
  private translateDomainErrors<T>(action: () => T): T {
    try {
      return action();
    } catch (error) {
      if (error instanceof DomainError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  /**
   * Lädt alle Ereignisse für das Auswahlmenü.
   *
   * Die Ereignisse werden anhand ihres Typs in zwei Gruppen aufgeteilt:
   * statische Ereignisse und normale Ereignisse.
   */
  async findForSelection(
    supabase: any,
    _userId: string,
  ): Promise<EventSelectionResult> {
    const events = await this.eventRepo.findSelectableEvents(supabase);

    // Statische Ereignisse für das Auswahlmenü zusammenstellen.
    const staticEvents = events
      .filter((event) => event.type === 'statisch')
      .map(({ id, name }) => ({ id, name }));

    // Normale Ereignisse für das Auswahlmenü zusammenstellen.
    const normalEvents = events
      .filter((event) => event.type === 'normal')
      .map(({ id, name }) => ({ id, name }));

    return {
      staticEvents,
      normalEvents,
    };
  }

  /**
   * Lädt alle Ereignisse eines Benutzers einschließlich ihrer zugehörigen Termine.
   */
  async findAll(
    supabase: any,
    userId: string,
  ): Promise<EventWithOccurrencesRecord[]> {
    return this.eventRepo.findAllEvents(userId, supabase);
  }

  /**
   * Löscht einen einzelnen Ereignistermin.
   *
   * Ablauf:
   * 1. Den Termin anhand seiner ID und der Benutzer-ID suchen.
   * 2. Prüfen, ob der Termin gelöscht werden darf.
   * 3. Den Termin aus der Datenbank löschen.
   */
  async deleteOccurrence(
    supabase: any,
    userId: string,
    occurrenceId: string,
    date: string,
    now: Date = new Date(),
  ): Promise<void> {
    // Den gewünschten Ereignistermin laden.
    const occurrence = await this.eventRepo.findOccurrenceById(
      occurrenceId,
      userId,
      supabase,
    );

    // Prüfen, ob der Termin existiert und dem Benutzer gehört.
    if (!occurrence || occurrence.userId !== userId) {
      throw new NotFoundException('Ereignistermin nicht gefunden.');
    }

    try {
      // Die Domain-Entity entscheidet, ob der Termin gelöscht werden darf.
      occurrence.ensureCanBeDeleted(date, now);
    } catch (error) {
      // Domain-Validierungsfehler in eine HTTP-Bad-Request-Antwort umwandeln.
      if (error instanceof DomainError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    // Den Termin nach erfolgreicher Domain-Prüfung aus der Datenbank löschen.
    const wasDeleted = await this.eventRepo.deleteOccurrence(
      occurrenceId,
      userId,
      supabase,
    );

    // Falls kein Datensatz gelöscht wurde, wird ein Not-Found-Fehler ausgelöst.
    if (!wasDeleted) {
      throw new NotFoundException('Ereignistermin nicht gefunden.');
    }
  }
}
