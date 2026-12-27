import {
  currentLoadValues,
  effectiveLoadValue,
  loadHistoryPoints,
  occursOn,
  stressToleranceForDay,
} from './load-history.policy';
import { HistoryOccurrence, LoadRating } from './load-history.types';

/**
 * Testfälle B, D, E, F, J (#240) und A, G (#203). Alle Zeiten mit Offset in deutscher Zeit angegeben.
 * Testfall-Tabelle: Kommentar „Testfälle (vor dem Code)“ in Issue #203.
 */

/** Schätzung beim Anlegen (ohne Terminausführung). */
const rating = (eventId: string, grade: number, ratedAt: string): LoadRating => ({
  eventId,
  grade,
  ratedAt: new Date(ratedAt),
});

/** Neubewertung einer Terminausführung nach ihrem Ende (#203). */
const rerating = (
  eventId: string,
  grade: number,
  ratedAt: string,
  occurrenceEnd: string,
  occurrenceId = 'T1',
): LoadRating => ({
  eventId,
  grade,
  ratedAt: new Date(ratedAt),
  occurrenceId,
  occurrenceEnd: new Date(occurrenceEnd),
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
      'B3 Neubewertung: Mittelwert aus Schätzung und Bewertung (geändert in #203, vorher -50)',
      [
        rating('sport', 3, '2026-12-01T10:00:00+01:00'),
        rerating('sport', 5, '2026-12-02T10:00:00+01:00', '2026-12-02T09:00:00+01:00'),
      ],
      -40,
    ],
    ['B4 GW: 1 ms vor Stichtag zählt', [rating('sport', 4, '2026-12-07T23:59:59.999+01:00')], -40],
    ['B5 GW: genau am Stichtag zählt nicht', [rating('sport', 4, '2026-12-08T00:00:00.000+01:00')], null],
    [
      'B6 unsortierte Eingabe (geändert in #203, vorher -50)',
      [
        rerating('sport', 5, '2026-12-02T10:00:00+01:00', '2026-12-02T09:00:00+01:00'),
        rating('sport', 3, '2026-12-01T10:00:00+01:00'),
      ],
      -40,
    ],
  ])('%s', (_id, ratings, expected) => {
    expect(effectiveLoadValue(ratings, END_OF_MONDAY)).toBe(expected);
  });
});

/**
 * #203 Gruppe A – Rechenregel für Neubewertungen (Risiken R1, R2, R3, R6).
 * PO-Entscheidungen (14.12.): (alt + neu) / 2, Rundung ab ,5 vom Betrag her auf (je Schritt),
 * Korrektur innerhalb 24 h – letzte zählt, Verrechnung in der Reihenfolge der Termine.
 * Skala: 1 → 0, 2 → -10, 3 → -30, 4 → -40, 5 → -50.
 */
describe('#203 A – Rechenregel Neubewertung (effectiveLoadValue)', () => {
  const LATER = new Date('2027-01-01T00:00:00+01:00');
  const S = (grade: number, ratedAt = '2026-12-01T09:00:00+01:00') => rating('sport', grade, ratedAt);

  it.each<[string, LoadRating[], number | null]>([
    ['A1 ÄK nur Schätzung', [S(3)], -30],
    [
      'A2 ÄK eine Neubewertung',
      [S(3), rerating('sport', 2, '2026-12-14T12:00:00+01:00', '2026-12-14T11:00:00+01:00')],
      -20,
    ],
    [
      'A3 GW Rundung ,5: -35 und -10 ergibt -22,5 → -23',
      [
        S(3),
        rerating('sport', 4, '2026-12-14T12:00:00+01:00', '2026-12-14T11:00:00+01:00', 'T1'),
        rerating('sport', 2, '2026-12-15T12:00:00+01:00', '2026-12-15T11:00:00+01:00', 'T2'),
      ],
      -23,
    ],
    [
      'A4 GW Rundung je Schritt: -5 → -2,5 → -3 → -1,5 → -2 (am Ende gerundet wäre es -1)',
      [
        S(2),
        rerating('sport', 1, '2026-12-14T12:00:00+01:00', '2026-12-14T11:00:00+01:00', 'T1'),
        rerating('sport', 1, '2026-12-15T12:00:00+01:00', '2026-12-15T11:00:00+01:00', 'T2'),
        rerating('sport', 1, '2026-12-16T12:00:00+01:00', '2026-12-16T11:00:00+01:00', 'T3'),
      ],
      -2,
    ],
    [
      'A5a Reihenfolge nach Termin: früherer Termin zuletzt bewertet',
      [
        S(3),
        rerating('sport', 5, '2026-12-14T14:00:00+01:00', '2026-12-14T10:00:00+01:00', 'T1'),
        rerating('sport', 1, '2026-12-14T13:00:00+01:00', '2026-12-14T12:00:00+01:00', 'T2'),
      ],
      -20,
    ],
    [
      'A5b Reihenfolge nach Termin: Abgabe in Terminreihenfolge (gleiches Ergebnis wie A5a)',
      [
        S(3),
        rerating('sport', 5, '2026-12-14T13:00:00+01:00', '2026-12-14T10:00:00+01:00', 'T1'),
        rerating('sport', 1, '2026-12-14T14:00:00+01:00', '2026-12-14T12:00:00+01:00', 'T2'),
      ],
      -20,
    ],
    [
      'A6 Korrektur innerhalb 24 h: nur die letzte Bewertung derselben Ausführung zählt',
      [
        S(3),
        rerating('sport', 5, '2026-12-14T13:00:00+01:00', '2026-12-14T11:00:00+01:00', 'T1'),
        rerating('sport', 1, '2026-12-14T14:00:00+01:00', '2026-12-14T11:00:00+01:00', 'T1'),
      ],
      -15,
    ],
    [
      'A7 Wochentermin: gleiche occurrenceId, zwei Wochen zählen getrennt (R2)',
      [
        S(3),
        rerating('sport', 1, '2026-12-07T12:00:00+01:00', '2026-12-07T11:00:00+01:00', 'W'),
        rerating('sport', 1, '2026-12-14T12:00:00+01:00', '2026-12-14T11:00:00+01:00', 'W'),
      ],
      -8,
    ],
    [
      'A8 zweite Schätzung (Altdaten aus #240) wird ignoriert (R3)',
      [S(3, '2026-12-01T09:00:00+01:00'), S(5, '2026-12-02T09:00:00+01:00')],
      -30,
    ],
    [
      'A9 ohne Schätzung zählt die erste Bewertung allein',
      [rerating('sport', 4, '2026-12-14T12:00:00+01:00', '2026-12-14T11:00:00+01:00')],
      -40,
    ],
    ['A11 ÄK keine Bewertung', [], null],
  ])('%s', (_id, ratings, expected) => {
    expect(effectiveLoadValue(ratings, LATER)).toBe(expected);
  });

  describe('A10 Stichtag (R6): Bewertung am Folgetag ändert den Vortag nicht', () => {
    const ratings = [
      S(3, '2026-12-13T10:00:00+01:00'),
      rerating('sport', 1, '2026-12-15T08:00:00+01:00', '2026-12-14T11:00:00+01:00'),
    ];

    it('A10a Stand Ende 14.12.: nur die Schätzung', () => {
      expect(effectiveLoadValue(ratings, new Date('2026-12-15T00:00:00+01:00'))).toBe(-30);
    });

    it('A10b Stand 15.12. 09:00: mit Neubewertung', () => {
      expect(effectiveLoadValue(ratings, new Date('2026-12-15T09:00:00+01:00'))).toBe(-15);
    });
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

  it('F2: ein Ereignis, Punkte chronologisch mit Belastungswert (geändert in #203)', () => {
    const result = loadHistoryPoints([
      rating('sport', 3, '2026-12-01T10:00:00+01:00'),
      rerating('sport', 4, '2026-12-02T10:00:00+01:00', '2026-12-02T09:00:00+01:00', 'T1'),
      rerating('sport', 2, '2026-12-03T10:00:00+01:00', '2026-12-03T09:00:00+01:00', 'T2'),
    ]);
    expect(result).toEqual([
      {
        eventId: 'sport',
        points: [
          { ratedAt: '2026-12-01T09:00:00.000Z', value: -30 },
          { ratedAt: '2026-12-02T09:00:00.000Z', value: -35 }, // (-30 + -40) / 2
          { ratedAt: '2026-12-03T09:00:00.000Z', value: -23 }, // (-35 + -10) / 2 = -22,5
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

  it('F4: unsortierte Eingabe wird chronologisch (geändert in #203)', () => {
    const result = loadHistoryPoints([
      rerating('sport', 5, '2026-12-02T10:00:00+01:00', '2026-12-02T09:00:00+01:00'),
      rating('sport', 3, '2026-12-01T10:00:00+01:00'),
    ]);
    expect(result[0].points.map((p) => p.value)).toEqual([-30, -40]);
  });
});

describe('currentLoadValues (J, für GET /api/stress-tolerance)', () => {
  const NOW = new Date('2026-12-07T12:00:00+01:00');

  it('J1: aktueller Wert je Ereignis (geändert in #203)', () => {
    const result = currentLoadValues(
      [
        rating('sport', 3, '2026-12-01T10:00:00+01:00'),
        rerating('sport', 4, '2026-12-05T10:00:00+01:00', '2026-12-05T09:00:00+01:00'),
        rating('lernen', 5, '2026-12-01T11:00:00+01:00'),
      ],
      NOW,
    );
    expect(result.get('sport')).toBe(-35);
    expect(result.get('lernen')).toBe(-50);
  });

  it('J2: Ereignis ohne Bewertung fehlt in der Map', () => {
    const result = currentLoadValues([rating('sport', 3, '2026-12-01T10:00:00+01:00')], NOW);
    expect(result.has('lernen')).toBe(false);
  });
});
