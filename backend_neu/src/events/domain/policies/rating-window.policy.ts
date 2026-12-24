import { berlinDateTime } from '../../../load-history/berlin-day';
import { occursOn } from '../../../load-history/load-history.policy';
import { HistoryOccurrence } from '../../../load-history/load-history.types';

/**
 * Zeitfenster für die Neubewertung eines Termins (#203, DIA Entscheidung 3, Risiken R4/R5).
 * Reine Funktion: kennt weder Datenbank noch HTTP. Der Service übersetzt die Ablehnung in 400.
 * Bewusst ohne DomainError, damit die Datei unabhängig vom Ordnerumbau #265 bleibt.
 */

export type RatingRejection = 'STATIC' | 'NOT_ON_DATE' | 'NOT_ENDED' | 'WINDOW_CLOSED';

export type RatingWindowResult =
  | { ok: true; occurrenceEnd: Date }
  | { ok: false; reason: RatingRejection };

/** Termin mit Endzeit, so wie ihn die Prüfung braucht. */
export interface RatableOccurrence extends HistoryOccurrence {
  endTime: string; // HH:mm oder HH:mm:ss (Supabase)
}

/** PO (17.11.): Nach Ende des Termins hat man 24 Stunden zum Neubewerten. */
export const RATING_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Darf die Ausführung des Termins am Kalendertag `date` jetzt bewertet werden?
 * Reihenfolge: statisch → findet an dem Tag statt → Ende ≤ jetzt < Ende + 24 h.
 */
export function checkRatingWindow(
  occurrence: RatableOccurrence,
  date: string,
  now: Date,
): RatingWindowResult {
  if (occurrence.isStatic) {
    return { ok: false, reason: 'STATIC' };
  }
  if (!occursOn(occurrence, date)) {
    return { ok: false, reason: 'NOT_ON_DATE' };
  }

  const occurrenceEnd = berlinDateTime(date, occurrence.endTime);
  if (now.getTime() < occurrenceEnd.getTime()) {
    return { ok: false, reason: 'NOT_ENDED' };
  }
  if (now.getTime() >= occurrenceEnd.getTime() + RATING_WINDOW_MS) {
    return { ok: false, reason: 'WINDOW_CLOSED' };
  }
  return { ok: true, occurrenceEnd };
}
