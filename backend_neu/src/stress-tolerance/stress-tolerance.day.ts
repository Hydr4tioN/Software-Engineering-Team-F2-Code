import { DayOccurrence, RangeOccurrence } from "./stress-tolerance.types";
import { STRESS_TOLERANCE_HISTORY } from "./stress-tolerance.constants";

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

/** Aktuelles Kalenderdatum (YYYY-MM-DD) in einer Zeitzone (Standard: Europe/Berlin). */
export function currentDateInTimeZone(
  now: Date = new Date(),
  timeZone: string = STRESS_TOLERANCE_HISTORY.TIME_ZONE,
): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

/** Verschiebt ein YYYY-MM-DD-Datum um `deltaDays` Tage (schaltjahr- und monatswechsel-sicher). */
export function addDays(date: string, deltaDays: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Liefert die aufsteigende Liste der letzten `days` abgeschlossenen Tage.
 * Der letzte Eintrag ist immer gestern in Europe/Berlin (AC 2 & AC 5).
 */
export function completedDateRange(
  days: number,
  now: Date = new Date(),
  timeZone: string = STRESS_TOLERANCE_HISTORY.TIME_ZONE,
): string[] {
  const today = currentDateInTimeZone(now, timeZone);
  const lastCompleted = addDays(today, -1);
  const start = addDays(lastCompleted, -(days - 1));

  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    dates.push(addDays(start, i));
  }
  return dates;
}

/**
 * Zeitstempel für das Ende eines Tages (23:59:59) in Europe/Berlin (CET/CEST-sicher).
 * Wird genutzt, um die an diesem Tag gültigen Belastungswerte aus load_history zu bestimmen.
 */
export function endOfBerlinDay(
  date: string,
  timeZone: string = STRESS_TOLERANCE_HISTORY.TIME_ZONE,
): Date {
  const [year, month, day] = date.split("-").map(Number);
  const utcGuess = Date.UTC(year, month - 1, day, 23, 59, 59);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcGuess));

  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);

  const tzAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );

  const offsetMs = tzAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs);
}

/** Filtert aus einer Bereichsliste alle Termine heraus, die am gegebenen Tag stattfinden. */
export function occurrencesForDate(
  occurrences: RangeOccurrence[],
  date: string,
): DayOccurrence[] {
  const weekday = isoWeekday(date);
  return occurrences.filter((occ) =>
    occ.repeat ? occ.weekday === weekday : occ.eventDate === date,
  );
}
