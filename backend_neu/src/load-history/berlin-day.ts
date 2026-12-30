import { DomainError } from '../events/domain/errors/domain.error';
import { isValidDate } from '../stress-tolerance/stress-tolerance.day';

/**
 * Tagesgrenzen in deutscher Zeit (Europe/Berlin), inkl. Sommer-/Winterzeit (#240, R3).
 * Kalendertage werden als 'YYYY-MM-DD' übergeben, Zeitpunkte als Date (UTC).
 */
const TIME_ZONE = 'Europe/Berlin';
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Abstand der Berliner Uhrzeit zu UTC in Minuten (+60 Winter, +120 Sommer). */
function berlinOffsetMinutes(instantMs: number): number {
  const parts = formatter.formatToParts(new Date(instantMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const wallClockAsUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  const instantSeconds = Math.floor(instantMs / 1000) * 1000;
  return Math.round((wallClockAsUtc - instantSeconds) / 60000);
}

function assertValidDate(date: string): void {
  if (!isValidDate(date)) {
    throw new DomainError('Bitte ein gültiges Datum im Format YYYY-MM-DD angeben.');
  }
}

/** Kalendertag um n Tage verschieben (ohne Zeitzonen-Effekte). */
export function addDays(date: string, days: number): string {
  assertValidDate(date);
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Anzahl Kalendertage von from bis to (beide inklusive). */
export function daysBetweenInclusive(from: string, to: string): number {
  assertValidDate(from);
  assertValidDate(to);
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY) + 1;
}

/** 00:00 Uhr (Berlin) an diesem Tag als UTC-Zeitpunkt. */
function midnightBerlin(date: string): Date {
  const utcMidnight = Date.parse(`${date}T00:00:00Z`);
  let result = utcMidnight - berlinOffsetMinutes(utcMidnight) * 60000;
  // zweiter Durchlauf, falls der Offset um Mitternacht ein anderer ist
  result = utcMidnight - berlinOffsetMinutes(result) * 60000;
  return new Date(result);
}

/** Tagesbeginn: 00:00 Uhr (Berlin) an diesem Tag, inklusive. */
export function dayStartBerlin(date: string): Date {
  assertValidDate(date);
  return midnightBerlin(date);
}

/**
 * Tagesende: 00:00 Uhr (Berlin) am Folgetag, ausschließlich.
 * Ein Zeitpunkt t gehört zum Tag, wenn dayStartBerlin(d) <= t < dayEndBerlin(d).
 */
export function dayEndBerlin(date: string): Date {
  return midnightBerlin(addDays(date, 1));
}

/**
 * Uhrzeit (HH:mm oder HH:mm:ss) an einem Kalendertag in Berlin als UTC-Zeitpunkt (#203).
 * Ersetzt new Date(`${date}T${time}`), das in der Zeitzone des Servers rechnet.
 */
export function berlinDateTime(date: string, time: string): Date {
  assertValidDate(date);
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
  if (!match || +match[1] > 23 || +match[2] > 59 || +(match[3] ?? 0) > 59) {
    throw new DomainError('Bitte eine gültige Uhrzeit im Format HH:mm angeben.');
  }
  const secondsOfDay = (+match[1] * 60 + +match[2]) * 60 + +(match[3] ?? 0);
  const wallClockAsUtc = Date.parse(`${date}T00:00:00Z`) + secondsOfDay * 1000;
  let result = wallClockAsUtc - berlinOffsetMinutes(wallClockAsUtc) * 60000;
  // zweiter Durchlauf, falls am Zielzeitpunkt ein anderer Offset gilt (Sommerzeit)
  result = wallClockAsUtc - berlinOffsetMinutes(result) * 60000;
  return new Date(result);
}
