import {
  currentLoadValues,
  effectiveLoadValue,
  loadHistoryPoints,
  occursOn,
  stressToleranceForDay,
} from './load-history.policy';
import { HistoryOccurrence, LoadRating } from './load-history.types';

/** Testfälle B, D, E, F, J (#240). Alle Zeiten mit Offset in deutscher Zeit angegeben. */

const rating = (eventId: string, grade: number, ratedAt: string): LoadRating => ({
  eventId,
  grade,
  ratedAt: new Date(ratedAt),
});

const occ = (
  eventId: string,
  opts: Partial<Omit<HistoryOccurrence, 'createdAt'>> & { createdAt?: string } = {},
): HistoryOccurrence => ({
  occurrenceId: `occ-${eventId}`,
  eventId,
  isStatic: opts.isStatic ?? false,
  eventDate: opts.eventDate ?? null,
  weekday: opts.weekday ?? null,
  createdAt: new Date(opts.createdAt ?? '2026-12-01T10:00:00+01:00'),
});

const MONDAY = '2026-12-07';
const END_OF_MONDAY = new Date('2026-12-08T00:00:00+01:00');

describe('effectiveLoadValue (B, R1/R2)', () => {
  it.each<[string, LoadRating[], number | null]>([
    ['B1 keine Bewertung', [], null],
    ['B2 eine Bewertung', [rating('sport', 3, '2026-12-01T10:00:00+01:00')], -30],
    [
      'B3 letzte Bewertung gilt',
      [rating('sport', 3, '2026-12-01T10:00:00+01:00'), rating('sport', 5, '2026-12-02T10:00:00+01:00')],
      -50,
    ],
    ['B4 GW: 1 ms vor Stichtag zählt', [rating('sport', 4, '2026-12-07T23:59:59.999+01:00')], -40],
    ['B5 GW: genau am Stichtag zählt nicht', [rating('sport', 4, '2026-12-08T00:00:00.000+01:00')], null],
    [
      'B6 unsortierte Eingabe',
      [rating('sport', 5, '2026-12-02T10:00:00+01:00'), rating('sport', 3, '2026-12-01T10:00:00+01:00')],
      -50,
    ],
  ])('%s', (_id, ratings, expected) => {
    expect(effectiveLoadValue(ratings, END_OF_MONDAY)).toBe(expected);
  });
});

describe('occursOn (D, R2) – Testtag Montag 07.12.2026', () => {
  it.each<[string, HistoryOccurrence, boolean]>([
    ['D1 einmalig, passendes Datum', occ('sport', { eventDate: '2026-12-07' }), true],
    ['D2 einmalig, anderes Datum', occ('sport', { eventDate: '2026-12-08' }), false],
    ['D3 wöchentlich, vorher angelegt', occ('sport', { weekday: 1 }), true],
    ['D4 wöchentlich, anderer Wochentag', occ('sport', { weekday: 2 }), false],
    ['D5 wöchentlich, später angelegt', occ('sport', { weekday: 1, createdAt: '2026-12-10T10:00:00+01:00' }), false],
    ['D6 GW: angelegt 23:59:59.999', occ('sport', { weekday: 1, createdAt: '2026-12-07T23:59:59.999+01:00' }), true],
    ['D7 GW: angelegt 00:00 Folgetag', occ('sport', { weekday: 1, createdAt: '2026-12-08T00:00:00.000+01:00' }), false],
  ])('%s', (_id, occurrence, expected) => {
    expect(occursOn(occurrence, MONDAY)).toBe(expected);
  });
});

describe('stressToleranceForDay (E, R2/R5) – Montag 07.12.2026', () => {
  const sportAm07 = occ('sport', { eventDate: MONDAY });
  const lernenAm07 = occ('lernen', { eventDate: MONDAY });

  it.each<[string, HistoryOccurrence[], LoadRating[], number]>([
    ['E1 Tag ohne Termine', [], [], 100],
    ['E2 ein bewerteter Termin', [sportAm07], [rating('sport', 3, '2026-12-01T10:00:00+01:00')], 70],
    [
      'E3 zwei bewertete Termine',
      [sportAm07, lernenAm07],
      [rating('sport', 3, '2026-12-01T10:00:00+01:00'), rating('lernen', 5, '2026-12-01T11:00:00+01:00')],
      20,
    ],
    [
      'E4 GW: nicht unter 0',
      [occ('a', { eventDate: MONDAY }), occ('b', { eventDate: MONDAY }), occ('c', { eventDate: MONDAY })],
      [
        rating('a', 5, '2026-12-01T10:00:00+01:00'),
        rating('b', 5, '2026-12-01T10:00:00+01:00'),
        rating('c', 5, '2026-12-01T10:00:00+01:00'),
      ],
      0,
    ],
    [
      'E5 Neubewertung am Folgetag ändert Montag nicht',
      [sportAm07],
      [rating('sport', 3, '2026-12-01T10:00:00+01:00'), rating('sport', 5, '2026-12-08T09:00:00+01:00')],
      70,
    ],
    ['E6 erste Bewertung erst am Folgetag', [sportAm07], [rating('sport', 3, '2026-12-08T09:00:00+01:00')], 100],
    [
      'E7 statisches Ereignis zählt nicht',
      [occ('vorlesung', { eventDate: MONDAY, isStatic: true })],
      [rating('vorlesung', 5, '2026-12-01T10:00:00+01:00')],
      100,
    ],
  ])('%s', (_id, occurrences, ratings, expected) => {
    expect(stressToleranceForDay(MONDAY, occurrences, ratings)).toBe(expected);
  });
});

describe('loadHistoryPoints (F, Daten für #238)', () => {
  it('F1: ohne Bewertungen leer', () => {
    expect(loadHistoryPoints([])).toEqual([]);
  });

  it('F2: ein Ereignis, Punkte chronologisch mit Belastungswert', () => {
    const result = loadHistoryPoints([
      rating('sport', 3, '2026-12-01T10:00:00+01:00'),
      rating('sport', 4, '2026-12-02T10:00:00+01:00'),
      rating('sport', 2, '2026-12-03T10:00:00+01:00'),
    ]);
    expect(result).toEqual([
      {
        eventId: 'sport',
        points: [
          { ratedAt: '2026-12-01T09:00:00.000Z', value: -30 },
          { ratedAt: '2026-12-02T09:00:00.000Z', value: -40 },
          { ratedAt: '2026-12-03T09:00:00.000Z', value: -10 },
        ],
      },
    ]);
  });

  it('F3: zwei Ereignisse getrennt', () => {
    const result = loadHistoryPoints([
      rating('sport', 3, '2026-12-01T10:00:00+01:00'),
      rating('lernen', 5, '2026-12-01T11:00:00+01:00'),
    ]);
    expect(result).toHaveLength(2);
    expect(result.find((h) => h.eventId === 'sport')?.points.map((p) => p.value)).toEqual([-30]);
    expect(result.find((h) => h.eventId === 'lernen')?.points.map((p) => p.value)).toEqual([-50]);
  });

  it('F4: unsortierte Eingabe wird chronologisch', () => {
    const result = loadHistoryPoints([
      rating('sport', 5, '2026-12-02T10:00:00+01:00'),
      rating('sport', 3, '2026-12-01T10:00:00+01:00'),
    ]);
    expect(result[0].points.map((p) => p.value)).toEqual([-30, -50]);
  });
});

describe('currentLoadValues (J, für GET /api/stress-tolerance)', () => {
  const NOW = new Date('2026-12-07T12:00:00+01:00');

  it('J1: aktueller Wert je Ereignis', () => {
    const result = currentLoadValues(
      [
        rating('sport', 3, '2026-12-01T10:00:00+01:00'),
        rating('sport', 4, '2026-12-05T10:00:00+01:00'),
        rating('lernen', 5, '2026-12-01T11:00:00+01:00'),
      ],
      NOW,
    );
    expect(result.get('sport')).toBe(-40);
    expect(result.get('lernen')).toBe(-50);
  });

  it('J2: Ereignis ohne Bewertung fehlt in der Map', () => {
    const result = currentLoadValues([rating('sport', 3, '2026-12-01T10:00:00+01:00')], NOW);
    expect(result.has('lernen')).toBe(false);
  });
});
