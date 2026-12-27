import { calculateStressTolerance } from '../stress-tolerance/stress-tolerance.policy';
import { isoWeekday } from '../stress-tolerance/stress-tolerance.day';
import { dayEndBerlin } from './berlin-day';
import { gradeToValue, roundHalfAwayFromZero } from './load-scale';
import {
  EventLoadHistory,
  HistoryOccurrence,
  LoadRating,
} from './load-history.types';

/**
 * Fachregeln der Belastungshistorie (#240, #203).
 * Reine Funktionen: kennen weder Datenbank noch HTTP.
 */

const byTime = (a: LoadRating, b: LoadRating) => a.ratedAt.getTime() - b.ratedAt.getTime();

/** Schätzung beim Anlegen: keiner Terminausführung zugeordnet. */
const isEstimate = (rating: LoadRating) => !rating.occurrenceEnd;

/** Terminausführung = Termin + Ende (bei Wochenterminen je Woche verschieden). */
const executionKey = (rating: LoadRating) =>
  `${rating.occurrenceId ?? ''}|${rating.occurrenceEnd!.getTime()}`;

const byOccurrenceEnd = (a: LoadRating, b: LoadRating) =>
  a.occurrenceEnd!.getTime() - b.occurrenceEnd!.getTime() ||
  (a.occurrenceId ?? '').localeCompare(b.occurrenceId ?? '');

/**
 * Rechenregel #203 (PO-Entscheidungen 14.12.):
 * 1. Startwert ist die erste Schätzung; spätere Schätzungen sind Altdaten aus #240 und zählen nicht.
 * 2. Je Terminausführung zählt nur die letzte Bewertung (Korrektur innerhalb 24 h).
 * 3. Verrechnet wird in der Reihenfolge der Termine (Terminende), nicht der Abgabe.
 * 4. Je Schritt: (bisheriger Wert + neue Bewertung) / 2, gerundet ab ,5 vom Betrag her auf.
 * Ohne Schätzung zählt die erste Bewertung allein. Erwartet mindestens eine Bewertung.
 */
function applyRatingRule(ratings: LoadRating[]): number {
  const chronological = [...ratings].sort(byTime);
  const estimate = chronological.find(isEstimate);

  const latestPerExecution = new Map<string, LoadRating>();
  for (const rating of chronological) {
    if (!isEstimate(rating)) latestPerExecution.set(executionKey(rating), rating);
  }
  const reratings = [...latestPerExecution.values()].sort(byOccurrenceEnd);

  const [first, ...rest] = estimate ? [estimate, ...reratings] : reratings;
  return rest.reduce(
    (value, rating) => roundHalfAwayFromZero((value + gradeToValue(rating.grade)) / 2),
    gradeToValue(first.grade),
  );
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
