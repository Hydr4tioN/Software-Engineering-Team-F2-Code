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
import { LoadHistoryRepository } from '../../load-history/load-history.repository';

/**
 * Ergebnis für das Ereignis-Auswahlmenü.
 * Die Ereignisse werden nach ihrem Typ in statische und normale Ereignisse aufgeteilt.
 */
export interface EventSelectionResult {
  staticEvents: { id: string; name: string }[];
  normalEvents: { id: string; name: string }[];
}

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
   * 6. Bei normalen Ereignissen die erste Bewertung in der Belastungshistorie speichern.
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

    // Den neuen Ereignistermin in der Datenbank speichern.
    const savedOccurrence = await this.eventRepo.saveOccurrence(
      newOccurrence,
      supabase,
    );

    // Bei normalen Ereignissen die erste Bewertung in die Belastungshistorie übernehmen.
    // Statische Ereignisse besitzen keinen individuellen Belastungswert.
    if (event.type !== 'statisch' && newOccurrence.loadValue !== null) {
      try {
        await this.loadHistory.append(
          {
            userId,
            eventId,
            occurrenceId: savedOccurrence.id ?? null,
            grade: newOccurrence.loadValue,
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
