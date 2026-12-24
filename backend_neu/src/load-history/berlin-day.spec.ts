import { DomainError } from '../events/domain/errors/domain.error';
import { dayEndBerlin } from './berlin-day';

/** Testfälle C1–C5 (#240, R3): Tagesende in deutscher Zeit. */
describe('dayEndBerlin', () => {
  it.each([
    ['C1 Winterzeit', '2026-12-06', '2026-12-06T23:00:00.000Z'],
    ['C2 Sommerzeit', '2026-07-15', '2026-07-15T22:00:00.000Z'],
    ['C3 Umstellung auf Sommerzeit', '2026-03-29', '2026-03-29T22:00:00.000Z'],
    ['C4 Umstellung auf Winterzeit', '2026-10-25', '2026-10-25T23:00:00.000Z'],
  ])('%s: Tagesende von %s ist %s', (_id, date, expected) => {
    expect(dayEndBerlin(date).toISOString()).toBe(expected);
  });

  it('C5: ungültiges Datum wird abgelehnt', () => {
    expect(() => dayEndBerlin('2026-02-30')).toThrow(DomainError);
  });
});
