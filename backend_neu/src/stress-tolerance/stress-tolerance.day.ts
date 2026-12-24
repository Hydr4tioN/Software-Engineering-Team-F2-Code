import { DayOccurrence } from "./stress-tolerance.types";

/** Prüft Format YYYY-MM-DD und ob es das Datum wirklich gibt (kein 2026-02-30). */
export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date)
  );
}

/** Wochentag nach ISO: 1 = Montag … 7 = Sonntag (wie in event_occurrences.weekday). */
export function isoWeekday(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}


/** 
 * Belastung eines statischen Ereignisses.
 * Statische Ereignisse haben immer Belastungsgrad "Leicht".
 * Leicht = -10 Punkte pro Stunde.
 */
export function staticLoadValue(
  startTime: string,
  endTime: string,
): number {
  const toMinutes = (time: string): number => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  const durationMinutes =
    toMinutes(endTime) - toMinutes(startTime);

  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    throw new Error("Ungültiger Zeitabschnitt");
  }

  const load = -(durationMinutes / 60) * 10;

return Math.sign(load) * Math.round(Math.abs(load));
}

/**
 * Belastungswerte aller Ereignistermine eines Tages.
 */
export function loadValuesForDay(
  occurrences: DayOccurrence[],
  loadValues: Map<string, number>,
): number[] {
  return occurrences.map((occurrence) => {
    if (occurrence.isStatic) {
      return staticLoadValue(
        occurrence.startTime,
        occurrence.endTime,
      );
    }

    return loadValues.get(occurrence.eventId) ?? 0;
  });
}
