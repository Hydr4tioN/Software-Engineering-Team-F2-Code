/**
 * Typen und Port für den Stresstoleranz-Endpoint (#220).
 *
 * Der Service kennt nur dieses Interface, nicht Supabase.
 * Die konkrete Datenquelle (Adapter) wird im Modul festgelegt –
 * gleiches Muster wie beim Kalender (CALENDAR_DATA_SOURCE).
 */

/** Ein Termin des Nutzers, der an einem bestimmten Tag stattfindet. */
export interface DayOccurrence {
  occurrenceId: string;
  eventId: string;
  eventName: string;
  isStatic: boolean;
  startTime: string; // HH:mm oder HH:mm:ss
  endTime: string;
}

/** Termin inkl. Datums-/Wiederholungsfeldern für die Bereichsabfrage. */
export interface RangeOccurrence extends DayOccurrence {
  eventDate: string | null; // YYYY-MM-DD bei Einzelterminen
  weekday: number | null; // 1–7 bei wöchentlichen Terminen
  repeat: boolean;
}

/** Antwort des Endpoints – das Frontend rechnet selbst nichts mehr. */
export interface StressToleranceResult {
  date: string; // YYYY-MM-DD
  value: number; // 0 … max
  max: number;
  min: number;
  consideredOccurrences: number;
}

/** Ein einzelner Balken im Verlaufsdiagramm (Datum + Stresstoleranz-Level). */
export interface StressToleranceHistoryEntry {
  date: string; // YYYY-MM-DD
  value: number; // 0 … max
  consideredOccurrences: number;
}

/** Antwort für GET /api/stress-tolerance/history. */
export interface StressToleranceHistoryResult {
  startDate: string; // ältester Tag im Zeitraum (YYYY-MM-DD)
  endDate: string; // zuletzt abgeschlossener Tag in Europe/Berlin (YYYY-MM-DD)
  max: number;
  min: number;
  entries: StressToleranceHistoryEntry[];
}


/**
 * Port: was der Service von außen braucht.
 * `client` ist der Supabase-Client im Namen des Users (aus dem Guard),
 * damit RLS greift – bewusst als Parameter, siehe DIA im PR.
 */
export type EventLoadValues = Map<string, number>;
export type DailyLoadValues = Map<string, EventLoadValues>;
export interface StressToleranceDataSource {
  findOccurrencesForDay(
    client: unknown,
    userId: string,
    date: string,
  ): Promise<DayOccurrence[]>;

  /** Belastungswert je Ereignis (eventId → Wert, z. B. -30). */
  findLoadValues(
    client: unknown,
    userId: string,
    eventIds: string[],
  ): Promise<EventLoadValues>;

  /** Alle relevanten Termine für einen Datumsbereich (Einzeltermine im Bereich + Serientermine). */
  findOccurrencesForRange(
    client: unknown,
    userId: string,
    startDate: string,
    endDate: string,
  ): Promise<RangeOccurrence[]>;

  /** Belastungswerte je Tag (date → Map<eventId, Wert>) aus der Belastungshistorie. */
  findLoadValuesForDates(
    client: unknown,
    userId: string,
    dates: string[],
    eventIds: string[],
  ): Promise<DailyLoadValues>;
}


export const STRESS_TOLERANCE_DATA_SOURCE = "STRESS_TOLERANCE_DATA_SOURCE";
