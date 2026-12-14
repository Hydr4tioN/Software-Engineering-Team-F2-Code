
import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { DomainError } from '../domain/errors/domain.error';
import { EventRepository } from '../domain/event.repository';
import { CreateEventOccurrenceDto } from './dto/create-event-occurrence.dto';
import { EventOccurrence } from '../domain/entities/event-occurrence.entity';
import { ScheduleClashPolicy } from '../domain/policies/schedule-clash.policy';
import { LoadHistoryRepository } from '../../load-history/load-history.repository';

@Injectable()
export class EventsService {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly loadHistory: LoadHistoryRepository,
  ) {}

  // Ereignis zu einem Datum oder Wochentag hinzufügen
  async addOccurrence(
    supabase: any,
    userId: string,
    eventId: string,
    dto: CreateEventOccurrenceDto,
  ) {
    // Prüfen, ob das Ereignis existiert
    const event = await this.eventRepo.findEventById(
      eventId,
      supabase,
    );

    if (!event) {
      throw new NotFoundException(
        'Ereignis nicht gefunden.',
      );
    }
    const loadValue = this.resolveLoadValue(event.type, dto.loadValue);

    let newOccurrence: EventOccurrence;

    try {
      newOccurrence = new EventOccurrence(
        eventId,
        userId,
        dto.startTime,
        dto.endTime,
        dto.eventDate,
        dto.weekday,
        loadValue
      );
   } catch (error: any) {
      if (error instanceof DomainError) {
        throw new BadRequestException(error.message);
      }
      const message =
        typeof error?.message === 'string'
          ? error.message.replace('DOMAIN_ERROR: ', '')
          : 'Ungültige Ereignisdaten.';
      throw new BadRequestException(message);
    }

    // Bereits vorhandene Ereignistermine laden
    const existingOccurrences =
      await this.eventRepo.getOccurrencesByUser(
        userId,
        supabase,
      );

    // Überschneidungen überprüfen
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

    // Ereignistermin speichern
    const saved = await this.eventRepo.saveOccurrence(
      newOccurrence,
      supabase,
    );

    // Erste Bewertung in die Belastungshistorie schreiben (#240)
    if (event.type !== 'statisch' && loadValue !== undefined && loadValue !== null) {
      try {
        await this.loadHistory.append(
          { userId, eventId, occurrenceId: saved?.id ?? null, grade: loadValue },
          supabase,
        );
      } catch (error) {
        // Bewusste technische Schuld (DIA #240): zwei Inserts ohne Transaktion
        console.error('[load-history] Erste Bewertung nicht gespeichert:', error);
        throw new InternalServerErrorException(
          'Der Termin wurde gespeichert, die Belastung aber nicht.',
        );
      }
    }

    return saved;
  }

  // Ereignisse für das Auswahlmenü laden (#193)
  async findForSelection(
    supabase: any,
    _userId: string,
  ) {
    const { data, error } = await supabase
      .from('events')
      .select('id, name, type')
      .order('name', { ascending: true });

    if (error) {
      throw new InternalServerErrorException(
        'Die Ereignisse konnten nicht geladen werden.',
      );
    }

    const events = data ?? [];

    // Statische Ereignisse
    const staticEvents = events
      .filter(
        (event: any) => event.type === 'statisch',
      )
      .map((event: any) => ({
        id: event.id,
        name: event.name,
      }));

    // Normale Ereignisse
    const normalEvents = events
      .filter(
        (event: any) => event.type === 'normal',
      )
      .map((event: any) => ({
        id: event.id,
        name: event.name,
      }));

    return {
      staticEvents,
      normalEvents,
    };
  }

  // Alle Ereignisse des Benutzers laden
  async findAll(
    supabase: any,
    userId: string,
  ) {
    return await this.eventRepo.findAllEvents(
      userId,
      supabase,
    );
  }

    // Ereignistermin löschen (#192)
  async deleteOccurrence(
    supabase: any,
    userId: string,
    occurrenceId: string,
    date: string,
  ): Promise<void> {

    const occurrence = await this.eventRepo.findOccurrenceById(
      occurrenceId,
      userId,
      supabase,
    );

    if (!occurrence || occurrence.user_id !== userId) {
      throw new NotFoundException(
        'Ereignistermin nicht gefunden.',
      );
    }

    if (occurrence.repeat) {
      throw new BadRequestException(
        'Wiederkehrende Ereignisse können derzeit nicht gelöscht werden.',
      );
    }

    if (occurrence.event_date !== date) {
      throw new BadRequestException(
        'Das Datum stimmt nicht mit dem Ereignistermin überein.',
      );
    }

    const eventEnd = new Date(
      `${occurrence.event_date}T${occurrence.end_time}`,
    );

    if (
      Number.isNaN(eventEnd.getTime()) ||
      new Date() >= eventEnd
    ) {
      throw new BadRequestException(
        'Abgeschlossene Ereignisse können nicht gelöscht werden.',
      );
    }

    await this.eventRepo.deleteOccurrence(
      occurrenceId,
      userId,
      supabase,
    );
  }
    private resolveLoadValue(type: string, requested?: number | null) {
    return type === 'statisch' ? 3 : requested;
  }
}
