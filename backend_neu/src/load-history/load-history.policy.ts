import { calculateStressTolerance } from '../stress-tolerance/stress-tolerance.policy';
import { isoWeekday } from '../stress-tolerance/stress-tolerance.day';
import { dayEndBerlin } from './berlin-day';
import { gradeToValue } from './load-scale';
import {
  EventLoadHistory,
  HistoryOccurrence,
  LoadRating,
} from './load-history.types';

/**
 * Fachregeln der Belastungshistorie (#240).
 * Reine Funktionen: kennen weder Datenbank noch HTTP.
 */

const byTime = (a: LoadRating, b: LoadRating) => a.ratedAt.getTime() - b.ratedAt.getTime();

/**
 * Rechenregel: aus den bisherigen Bewertungen (chronologisch) den gültigen Wert bilden.
 * Bis #203 gilt die letzte Bewertung. Die Mittelwert-Regel aus #203 wird nur hier eingebaut.
 */
function applyRatingRule(chronological: LoadRating[]): number {
  return gradeToValue(chronological[chronological.length - 1].grade);
}

/** Gültiger Belastungswert vor dem Zeitpunkt asOf (ausschließlich), null ohne Bewertung. */
export function effectiveLoadValue(ratings: LoadRating[], asOf: Date): number | null {
  const relevant = ratings
    .filter((r) => r.ratedAt.getTime() < asOf.getTime())
    .sort(byTime);
  return relevant.length ? applyRatingRule(relevant) : null;
}

/** Findet der Termin an diesem Tag statt – und gab es ihn da schon? */
export function occursOn(occurrence: HistoryOccurrence, date: string): boolean {
  if (occurrence.eventDate) {
    return occurrence.eventDate === date;
  }
  if (occurrence.weekday === null || occurrence.weekday === undefined) {
    return false;
  }
  return (
    occurrence.weekday === isoWeekday(date) &&
    occurrence.createdAt.getTime() < dayEndBerlin(date).getTime()
  );
}

/**
 * Stresstoleranz eines Tages mit dem Stand zum Tagesende (Berlin).
 * Statische Ereignisse zählen vorerst nicht (wie in GET /api/stress-tolerance, TODO #201).
 */
export function stressToleranceForDay(
  date: string,
  occurrences: HistoryOccurrence[],
  ratings: LoadRating[],
): number {
  const dayEnd = dayEndBerlin(date);
  const loadValues = occurrences
    .filter((o) => !o.isStatic && occursOn(o, date))
    .map(
      (o) => effectiveLoadValue(ratings.filter((r) => r.eventId === o.eventId), dayEnd) ?? 0,
    );
  return calculateStressTolerance(loadValues);
}

function groupByEvent(ratings: LoadRating[]): Map<string, LoadRating[]> {
  const groups = new Map<string, LoadRating[]>();
  for (const rating of ratings) {
    const group = groups.get(rating.eventId) ?? [];
    group.push(rating);
    groups.set(rating.eventId, group);
  }
  return groups;
}

/** Verlaufspunkte je Ereignis für #238: gültiger Wert nach jeder Bewertung. */
export function loadHistoryPoints(ratings: LoadRating[]): EventLoadHistory[] {
  return [...groupByEvent(ratings)].map(([eventId, group]) => {
    const chronological = [...group].sort(byTime);
    return {
      eventId,
      points: chronological.map((rating, index) => ({
        ratedAt: rating.ratedAt.toISOString(),
        value: applyRatingRule(chronological.slice(0, index + 1)),
      })),
    };
  });
}

/** Aktuell gültige Belastungswerte je Ereignis (für GET /api/stress-tolerance). */
export function currentLoadValues(ratings: LoadRating[], now: Date): Map<string, number> {
  const result = new Map<string, number>();
  for (const [eventId, group] of groupByEvent(ratings)) {
    const value = effectiveLoadValue(group, now);
    if (value !== null) result.set(eventId, value);
  }
  return result;
}
