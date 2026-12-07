import {
  EventLoadHistory,
  HistoryOccurrence,
  LoadRating,
} from './load-history.types';

/**
 * Fachregeln der Belastungshistorie (#240).
 * Reine Funktionen: kennen weder Datenbank noch HTTP.
 */

/** Gültiger Belastungswert vor dem Zeitpunkt asOf (bis #203: letzte Bewertung gilt). */
export function effectiveLoadValue(_ratings: LoadRating[], _asOf: Date): number | null {
  throw new Error('noch nicht implementiert (#240)');
}

/** Findet der Termin an diesem Tag statt (und gab es ihn da schon)? */
export function occursOn(_occurrence: HistoryOccurrence, _date: string): boolean {
  throw new Error('noch nicht implementiert (#240)');
}

/** Stresstoleranz eines Tages mit dem Stand zum Tagesende. */
export function stressToleranceForDay(
  _date: string,
  _occurrences: HistoryOccurrence[],
  _ratings: LoadRating[],
): number {
  throw new Error('noch nicht implementiert (#240)');
}

/** Verlaufspunkte je Ereignis für #238. */
export function loadHistoryPoints(_ratings: LoadRating[]): EventLoadHistory[] {
  throw new Error('noch nicht implementiert (#240)');
}

/** Aktuell gültige Belastungswerte je Ereignis (für GET /api/stress-tolerance). */
export function currentLoadValues(_ratings: LoadRating[], _now: Date): Map<string, number> {
  throw new Error('noch nicht implementiert (#240)');
}
