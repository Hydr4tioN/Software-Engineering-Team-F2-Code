/**
 * Typen für die Belastungshistorie (#240).
 *
 * Grundidee: Jede Bewertung ist eine eigene, unveränderliche Zeile.
 * Gültige Belastungswerte und Tageswerte werden daraus berechnet, nicht gespeichert.
 */

/** Eine einzelne Bewertung eines Ereignisses durch den Nutzer. */
export interface LoadRating {
  eventId: string;
  grade: number; // Belastungsgrad 1–5 (#202)
  ratedAt: Date;
  /** Bewerteter Termin (#203); bei der Schätzung beim Anlegen nur informativ. */
  occurrenceId?: string | null;
  /**
   * Ende der bewerteten Terminausführung (#203).
   * null/undefined = Schätzung beim Anlegen des ersten Termins.
   */
  occurrenceEnd?: Date | null;
}

/** Neue Bewertung, die gespeichert werden soll. */
export interface NewLoadRating {
  userId: string;
  eventId: string;
  occurrenceId: string | null;
  grade: number;
  /** Ende der bewerteten Terminausführung (#203), null bei der Schätzung. */
  occurrenceEnd?: Date | null;
}

/** Termin, so wie ihn die Historie für die Tagesberechnung braucht. */
export interface HistoryOccurrence {
  occurrenceId: string;
  eventId: string;
  isStatic: boolean;
  eventDate: string | null; // YYYY-MM-DD bei einmaligen Terminen
  weekday: number | null; // 1 = Montag … 7 = Sonntag bei wöchentlichen Terminen
  createdAt: Date; // ab hier zählt ein wöchentlicher Termin
}

/** Ein Punkt im Ereignis-Verlauf (#238). */
export interface LoadHistoryPoint {
  ratedAt: string; // ISO-Zeitstempel
  value: number; // Belastungswert 0 … -50
}

export interface EventLoadHistory {
  eventId: string;
  points: LoadHistoryPoint[];
}

/** Stresstoleranz eines vergangenen Tages (#239). */
export interface DailyStressTolerance {
  date: string; // YYYY-MM-DD
  value: number; // 0 … 100
}
