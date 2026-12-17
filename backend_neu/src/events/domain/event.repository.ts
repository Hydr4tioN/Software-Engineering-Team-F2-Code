
import { EventOccurrence, EventType } from './entities/event-occurrence.entity';

/**
 * Enthält die grundlegenden Informationen eines Events.
 * Wird verwendet, wenn nur die ID und der Event-Typ benötigt werden.
 */
export interface EventSummary {
  id: string;
  type: EventType;
}

/**
 * Beschreibt ein Event, das dem Benutzer zur Auswahl angezeigt werden kann.
 */
export interface SelectableEvent {
  id: string;
  name: string;
  type: EventType;
}

/**
 * Definiert die Datenstruktur eines Event-Vorkommens,
 * wie sie in der Datenbank gespeichert wird.
 *
 * Die Feldnamen entsprechen der Datenbankstruktur.
 */
export interface EventOccurrenceRecord {
  id: string;
  event_id: string;
  user_id: string;
  event_date: string | null;
  weekday: number | null;
  start_time: string;
  end_time: string;
  repeat: boolean;
  load_value: number | null;
  created_at?: string | null;
}

/**
 * Enthält ein Event zusammen mit allen zugehörigen Event-Vorkommen.
 * Wird beispielsweise für die Darstellung einer vollständigen Event-Übersicht verwendet.
 */
export interface EventWithOccurrencesRecord {
  id: string;
  name: string;
  type: EventType;
  created_at: string | null;
  event_occurrences: EventOccurrenceRecord[];
}

// Port (Schnittstelle) für den Zugriff auf Event-Daten.
// Definiert die verfügbaren Datenbankoperationen, ohne deren Implementierung festzulegen.
// Die konkrete Implementierung erfolgt durch einen Repository-Adapter.
export abstract class EventRepository {

  /**
   * Lädt alle Event-Vorkommen eines bestimmten Benutzers.
   */
  abstract getOccurrencesByUser(
    userId: string,
    dbClient: any,
  ): Promise<EventOccurrence[]>;

  /**
   * Speichert ein Event-Vorkommen in der Datenbank.
   * Gibt den gespeicherten Datensatz zurück.
   */
  abstract saveOccurrence(
    occurrence: EventOccurrence,
    dbClient: any,
  ): Promise<EventOccurrenceRecord>;

  /**
   * Lädt alle Events eines Benutzers einschließlich ihrer Vorkommen.
   */
  abstract findAllEvents(
    userId: string,
    dbClient: any,
  ): Promise<EventWithOccurrencesRecord[]>;

  /**
   * Sucht ein Event anhand seiner ID.
   * Gibt null zurück, wenn kein passendes Event gefunden wurde.
   */
  abstract findEventById(
    eventId: string,
    dbClient: any,
  ): Promise<EventSummary | null>;

  /**
   * Liefert alle Events, die dem Benutzer zur Auswahl angeboten werden können.
   */
  abstract findSelectableEvents(
    dbClient: any,
  ): Promise<SelectableEvent[]>;

  // Funktionen zum Löschen eines Event-Vorkommens (#192).

  /**
   * Sucht ein bestimmtes Event-Vorkommen anhand seiner ID und Benutzer-ID.
   * Gibt null zurück, wenn kein passendes Vorkommen gefunden wurde.
   */
  abstract findOccurrenceById(
    occurrenceId: string,
    userId: string,
    dbClient: any,
  ): Promise<EventOccurrence | null>;

  /**
   * Löscht ein Event-Vorkommen anhand seiner ID und Benutzer-ID.
   * Gibt true zurück, wenn das Löschen erfolgreich war, andernfalls false.
   */
  abstract deleteOccurrence(
    occurrenceId: string,
    userId: string,
    dbClient: any,
  ): Promise<boolean>;
}
