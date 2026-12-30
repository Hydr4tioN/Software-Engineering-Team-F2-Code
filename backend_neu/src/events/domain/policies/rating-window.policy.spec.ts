import { checkRatingWindow, RatableOccurrence, RatingWindowResult } from './rating-window.policy';

/**
 * #203 Gruppe B – Zeitfenster für die Neubewertung (Risiken R4, R5).
 * Testfall-Tabelle: Kommentar „Testfälle (vor dem Code)“ in Issue #203.
 * Alle Zeiten Europe/Berlin (Dezember = UTC+1). Termin T: Mo 14.12.2026, 10:00–11:00.
 */

const occ = (opts: Partial<RatableOccurrence> = {}): RatableOccurrence => ({
  occurrenceId: 'T1',
  eventId: 'sport',
  isStatic: false,
  eventDate: '2026-12-14',
  weekday: null,
  createdAt: new Date('2026-12-01T10:00:00+01:00'),
  endTime: '11:00',
  ...opts,
});

const weekly = (opts: Partial<RatableOccurrence> = {}) =>
  occ({ eventDate: null, weekday: 1, ...opts }); // Montag

const at = (iso: string) => new Date(iso);
const OK_END_14 = { ok: true, occurrenceEnd: new Date('2026-12-14T10:00:00.000Z') };

describe('#203 B – checkRatingWindow', () => {
  it.each<[string, RatableOccurrence, string, Date, RatingWindowResult]>([
    ['B1 GW zu früh: 1 Minute vor Ende', occ(), '2026-12-14', at('2026-12-14T10:59:00+01:00'), { ok: false, reason: 'NOT_ENDED' }],
    ['B2 GW genau am Ende', occ(), '2026-12-14', at('2026-12-14T11:00:00+01:00'), OK_END_14 as RatingWindowResult],
    ['B3 GW letzte Minute im Fenster', occ(), '2026-12-14', at('2026-12-15T10:59:00+01:00'), OK_END_14 as RatingWindowResult],
    ['B4 GW genau 24 h nach Ende', occ(), '2026-12-14', at('2026-12-15T11:00:00+01:00'), { ok: false, reason: 'WINDOW_CLOSED' }],
    [
      'B5 Zeitzone: Ende 23:30 Berlin = 22:30 UTC, jetzt 22:45 UTC',
      occ({ endTime: '23:30' }),
      '2026-12-14',
      at('2026-12-14T22:45:00Z'),
      { ok: true, occurrenceEnd: new Date('2026-12-14T22:30:00.000Z') },
    ],
    ['B6 ÄK Datum passt nicht zum Einzeltermin', occ(), '2026-12-15', at('2026-12-15T12:00:00+01:00'), { ok: false, reason: 'NOT_ON_DATE' }],
    ['B7 ÄK Wochentermin gültig', weekly(), '2026-12-14', at('2026-12-14T11:30:00+01:00'), OK_END_14 as RatingWindowResult],
    ['B8 ÄK Wochentermin, falscher Wochentag', weekly(), '2026-12-15', at('2026-12-15T12:00:00+01:00'), { ok: false, reason: 'NOT_ON_DATE' }],
    [
      'B9 ÄK Wochentermin vor seiner Anlage',
      weekly({ createdAt: new Date('2026-12-10T10:00:00+01:00') }),
      '2026-12-07',
      at('2026-12-07T11:30:00+01:00'),
      { ok: false, reason: 'NOT_ON_DATE' },
    ],
    ['B10 ÄK statisches Ereignis', occ({ isStatic: true }), '2026-12-14', at('2026-12-14T11:30:00+01:00'), { ok: false, reason: 'STATIC' }],
    ['B11 Endzeit mit Sekunden (Supabase)', occ({ endTime: '11:00:00' }), '2026-12-14', at('2026-12-14T11:00:00+01:00'), OK_END_14 as RatingWindowResult],
  ])('%s', (_id, occurrence, date, now, expected) => {
    expect(checkRatingWindow(occurrence, date, now)).toEqual(expected);
  });
});
