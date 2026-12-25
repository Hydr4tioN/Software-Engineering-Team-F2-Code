import { BadRequestException } from '@nestjs/common';
import { isValidDate } from '../stress-tolerance/stress-tolerance.day';
import { addDays, daysBetweenInclusive } from './berlin-day';

/** Höchstens so viele Tage pro Abfrage (#240). */
export const MAX_RANGE_DAYS = 366;

/**
 * Prüft den Zeitraum und liefert alle Tage von from bis to (beide inklusive).
 * Gemeinsam genutzt von Belastungshistorie (#240) und Energielevel-Verlauf (#264).
 */
export function daysInRange(from: string, to: string): string[] {
  if (!from || !to || !isValidDate(from) || !isValidDate(to)) {
    throw new BadRequestException('Bitte from und to als gültiges Datum (YYYY-MM-DD) angeben.');
  }
  const count = daysBetweenInclusive(from, to);
  if (count < 1) {
    throw new BadRequestException('from darf nicht nach to liegen.');
  }
  if (count > MAX_RANGE_DAYS) {
    throw new BadRequestException(`Der Zeitraum darf höchstens ${MAX_RANGE_DAYS} Tage umfassen.`);
  }
  return Array.from({ length: count }, (_, i) => addDays(from, i));
}
