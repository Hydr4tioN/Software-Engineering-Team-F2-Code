
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { EventRepository } from '../domain/event.repository';
import { EventOccurrence } from '../domain/entities/event-occurrence.entity';
import {
  EventOccurrenceRow,
  EventSummaryRow,
  EventWithOccurrencesRow,
  OccurrenceDomainRow,
  SelectableEventRow,
  SupabaseResult,
} from './supabase-event.types';

/**
 * Enthält die Spalten, die für die Verarbeitung einer EventOccurrence
 * aus der Datenbank benötigt werden.
 */
const OCCURRENCE_COLUMNS =
  'id, event_id, user_id, event_date, weekday, start_time, end_time, repeat, load_value';

/**
 * Supabase-Adapter für das EventRepository.
 *
 * Implementiert den Repository-Port aus der Domain-Schicht
 * und übernimmt die Kommunikation mit der Supabase-Datenbank.
 */
@Injectable()
export class SupabaseEventRepository implements EventRepository {

  /**
   * Lädt alle Ereignisse, die dem Benutzer zur Auswahl angeboten werden.
   * Die Ergebnisse werden alphabetisch nach dem Namen sortiert.
   */
  async findSelectableEvents(
    supabase: SupabaseClient,
  ): Promise<SelectableEventRow[]> {
    const { data: selectableRows, error } = (await supabase
      .from('events')
      .select('id, name, type')
      .order('name', { ascending: true })) as SupabaseResult<
      SelectableEventRow[]
    >;

    if (error) {
      throw new InternalServerErrorException(
        'Die Ereignisse konnten nicht geladen werden.',
      );
    }

    return selectableRows ?? [];
  }

  /**
   * Sucht ein Ereignis anhand seiner ID.
   * Gibt null zurück, wenn kein passendes Ereignis gefunden wurde.
   */
  async findEventById(
    eventId: string,
    supabase: SupabaseClient,
  ): Promise<EventSummaryRow | null> {
    const { data: eventRow, error } = (await supabase
      .from('events')
      .select('id, type')
      .eq('id', eventId)
      .maybeSingle()) as SupabaseResult<EventSummaryRow>;

    if (error) {
      throw new InternalServerErrorException(
        'Das Ereignis konnte nicht überprüft werden.',
      );
    }

    return eventRow;
  }

  /**
   * Lädt alle Ereignistermine eines bestimmten Benutzers.
   * Die Datenbankeinträge werden anschließend in Domain-Entities umgewandelt.
   */
  async getOccurrencesByUser(
    userId: string,
    supabase: SupabaseClient,
  ): Promise<EventOccurrence[]> {
    const { data: occurrenceRows, error } = (await supabase
      .from('event_occurrences')
      .select(OCCURRENCE_COLUMNS)
      .eq('user_id', userId)) as SupabaseResult<OccurrenceDomainRow[]>;

    if (error) {
      throw new InternalServerErrorException(
        'Die Terminprüfung ist fehlgeschlagen.',
      );
    }

    return (occurrenceRows ?? []).map((row) => this.toDomain(row, userId));
  }

  /**
   * Wandelt einen Datenbankdatensatz in eine Domain-Entity um.
   *
   * Die Uhrzeiten werden auf das Format HH:mm gekürzt.
   * Falls die Benutzer-ID im Datensatz fehlt, wird die übergebene
   * Benutzer-ID als Ersatz verwendet.
   *
   * Ungültige Daten werden protokolliert und als interner Serverfehler behandelt.
   */
  private toDomain(
    row: OccurrenceDomainRow,
    fallbackUserId: string,
  ): EventOccurrence {
    try {
      const startTime = row.start_time.slice(0, 5);
      const endTime = row.end_time.slice(0, 5);

      return new EventOccurrence(
        row.event_id,
        row.user_id ?? fallbackUserId,
        startTime,
        endTime,
        row.event_date ?? null,
        row.weekday ?? null,
        row.load_value ?? null,
        row.id,
      );
    } catch (error) {
      console.error(`Ungültige Termindaten in DB (id: ${row?.id}):`, error);
      throw new InternalServerErrorException(
        'Gespeicherte Termindaten sind ungültig.',
      );
    }
  }

  /**
   * Speichert einen neuen Ereignistermin in der Datenbank.
   * Gibt den neu gespeicherten Datenbankdatensatz zurück.
   */
  async saveOccurrence(
    occurrence: EventOccurrence,
    supabase: SupabaseClient,
  ): Promise<EventOccurrenceRow> {
    const { data: insertedRow, error } = (await supabase
      .from('event_occurrences')
      .insert({
        event_id: occurrence.eventId,
        user_id: occurrence.userId,
        event_date: occurrence.eventDate ?? null,
        weekday: occurrence.weekday ?? null,
        start_time: occurrence.startTime,
        end_time: occurrence.endTime,
        repeat: occurrence.isRepeat,
        load_value: occurrence.loadValue ?? null,
      })
      .select()
      .single()) as SupabaseResult<EventOccurrenceRow>;

    if (error || !insertedRow) {
      throw new InternalServerErrorException(
        'Der Ereignistermin konnte nicht erstellt werden.',
      );
    }

    return insertedRow;
  }

  /**
   * Lädt alle Ereignisse eines Benutzers einschließlich ihrer zugehörigen Termine.
   * Die Ereignisse werden nach ihrem Erstellungsdatum absteigend sortiert.
   */
  async findAllEvents(
    userId: string,
    supabase: SupabaseClient,
  ): Promise<EventWithOccurrencesRow[]> {
    const { data: eventRows, error } = (await supabase
      .from('events')
      .select('*, event_occurrences(*)')
      .eq('event_occurrences.user_id', userId)
      .order('created_at', { ascending: false })) as SupabaseResult<
      EventWithOccurrencesRow[]
    >;

    if (error) {
      throw new InternalServerErrorException(
        'Die Ereignisse konnten nicht geladen werden.',
      );
    }

    return eventRows ?? [];
  }

  /**
   * Sucht einen einzelnen Ereignistermin anhand seiner ID und der Benutzer-ID.
   * Gibt null zurück, wenn kein passender Datensatz gefunden wurde.
   *
   * Die gefundene Datenbankzeile wird in eine Domain-Entity umgewandelt.
   */
  async findOccurrenceById(
    occurrenceId: string,
    userId: string,
    supabase: SupabaseClient,
  ): Promise<EventOccurrence | null> {
    const { data: occurrenceRow, error } = (await supabase
      .from('event_occurrences')
      .select(OCCURRENCE_COLUMNS)
      .eq('id', occurrenceId)
      .eq('user_id', userId)
      .maybeSingle()) as SupabaseResult<OccurrenceDomainRow>;

    if (error) {
      throw new InternalServerErrorException(
        'Der Ereignistermin konnte nicht geladen werden.',
      );
    }

    return occurrenceRow ? this.toDomain(occurrenceRow, userId) : null;
  }

  /**
   * Löscht einen einmaligen Ereignistermin anhand seiner ID und der Benutzer-ID.
   *
   * Gibt true zurück, wenn ein Datensatz gelöscht wurde,
   * andernfalls false.
   */
  async deleteOccurrence(
    occurrenceId: string,
    userId: string,
    supabase: SupabaseClient,
  ): Promise<boolean> {
    const { data: deletedRow, error } = (await supabase
      .from('event_occurrences')
      .delete()
      .eq('id', occurrenceId)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle()) as SupabaseResult<Pick<EventOccurrenceRow, 'id'>>;

    if (error) {
      throw new InternalServerErrorException(
        'Der Ereignistermin konnte nicht gelöscht werden.',
      );
    }

    return Boolean(deletedRow);
  }
}
