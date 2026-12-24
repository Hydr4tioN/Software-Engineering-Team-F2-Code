
import { PostgrestError } from '@supabase/supabase-js';
import { EventType } from '../domain/entities/event-occurrence.entity';

/**
 * Repräsentiert einen Datensatz der Tabelle „events“ in der Datenbank.
 */
export interface EventRow {
  id: string;
  name: string;
  type: EventType;
  created_at: string | null;
}

/**
 * Enthält nur die ID und den Typ eines Ereignisses.
 * Wird verwendet, wenn keine weiteren Informationen benötigt werden.
 */
export type EventSummaryRow = Pick<EventRow, 'id' | 'type'>;

/**
 * Enthält die Informationen eines Ereignisses,
 * das dem Benutzer zur Auswahl angeboten werden kann.
 */
export type SelectableEventRow = Pick<EventRow, 'id' | 'name' | 'type'>;

/**
 * Repräsentiert einen Datensatz der Tabelle „event_occurrences“.
 * Die Attributnamen entsprechen der Datenbankstruktur (snake_case).
 */
export interface EventOccurrenceRow {
  id: string;
  event_id: string;
  user_id: string;
  event_date: string | null;
  weekday: number | null;
  start_time: string;
  end_time: string;
  repeat: boolean;
  load_value: number | null;
  created_at: string | null;
}

/**
 * Datenbankdatensatz einer EventOccurrence ohne das Attribut „created_at“.
 * Wird verwendet, wenn der Erstellungszeitpunkt nicht benötigt wird.
 */
export type OccurrenceDomainRow = Omit<EventOccurrenceRow, 'created_at'>;

/**
 * Repräsentiert ein Ereignis zusammen mit allen zugehörigen Terminen.
 */
export interface EventWithOccurrencesRow extends EventRow {
  event_occurrences: EventOccurrenceRow[];
}

/**
 * Einheitliches Rückgabeformat für Supabase-Abfragen.
 * Enthält entweder die angeforderten Daten oder einen Datenbankfehler.
 *
 * @template T Typ der zurückgegebenen Daten.
 */
export interface SupabaseResult<T> {
  data: T | null;
  error: PostgrestError | null;
}
