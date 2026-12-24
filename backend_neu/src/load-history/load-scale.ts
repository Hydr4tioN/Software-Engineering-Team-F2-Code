import { DomainError } from '../events/domain/errors/domain.error';

/**
 * Umrechnung Belastungsgrad (1–5) → Belastungswert (#202, #240).
 * Werte wie im Frontend (timelineUtils.LEVELS), vom PO bestätigt.
 * Änderungen an der Skala nur hier vornehmen.
 */
export const LOAD_SCALE: Readonly<Record<number, number>> = {
  1: 0, // entspannt
  2: -10, // leicht
  3: -30, // moderat
  4: -40, // anstrengend
  5: -50, // erschöpfend
};

export function gradeToValue(grade: number): number {
  if (!Number.isInteger(grade) || !(grade in LOAD_SCALE)) {
    throw new DomainError('Der Belastungsgrad muss eine ganze Zahl zwischen 1 und 5 sein.');
  }
  return LOAD_SCALE[grade];
}

/**
 * Rundungsregel des PO (17.11., #203): ab ,5 vom Betrag her auf, darunter ab.
 * -22,5 → -23, -22,4 → -22. Math.round allein würde -22,5 auf -22 runden.
 */
export function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}
