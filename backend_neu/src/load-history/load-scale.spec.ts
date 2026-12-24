import { DomainError } from '../events/domain/errors/domain.error';
import { gradeToValue } from './load-scale';

/** Testfälle A1–A8 (#240): Skala aus #202. */
describe('gradeToValue', () => {
  it.each([
    ['A1', 1, 0],
    ['A2', 2, -10],
    ['A3', 3, -30],
    ['A4', 4, -40],
    ['A5', 5, -50],
  ])('%s: Grad %d → Belastungswert %d', (_id, grade, expected) => {
    expect(gradeToValue(grade)).toBe(expected);
  });

  it.each([
    ['A6', 0],
    ['A7', 6],
    ['A8', 2.5],
  ])('%s: Grad %d wird abgelehnt', (_id, grade) => {
    expect(() => gradeToValue(grade)).toThrow(DomainError);
  });
});
