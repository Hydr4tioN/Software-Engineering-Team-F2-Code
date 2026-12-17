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

export function checkRatingWindow(
  _occurrence: RatableOccurrence,
  _date: string,
  _now: Date,
): RatingWindowResult {
  throw new Error('TODO #203: checkRatingWindow');
}
