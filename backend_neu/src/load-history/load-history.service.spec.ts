import { BadRequestException } from '@nestjs/common';
import { LoadHistoryService } from './load-history.service';
import { LoadHistoryRepository } from './load-history.repository';
import { HistoryOccurrence, LoadRating } from './load-history.types';

/** Testfälle G1–G7 (#240): Eingabeprüfung und Abfrage nur eigener Daten. */
class FakeLoadHistoryRepository implements LoadHistoryRepository {
  constructor(
    private readonly ratings: LoadRating[] = [],
    private readonly occurrences: HistoryOccurrence[] = [],
  ) {}

  append = jest.fn(async () => undefined);
  findRatingsByUser = jest.fn(async () => this.ratings);
  findOccurrencesByUser = jest.fn(async () => this.occurrences);
  hasRating = jest.fn(async () => this.ratings.length > 0);
}

const CLIENT = {};
const USER = 'user-1';

describe('LoadHistoryService.getStressToleranceRange (G)', () => {
  it('G1: GW kleinster Bereich – ein Tag', async () => {
    const service = new LoadHistoryService(new FakeLoadHistoryRepository());
    const result = await service.getStressToleranceRange(CLIENT, USER, '2026-12-07', '2026-12-07');
    expect(result).toEqual([{ date: '2026-12-07', value: 100 }]);
  });

  it('G2: GW größter Bereich – 366 Tage', async () => {
    const service = new LoadHistoryService(new FakeLoadHistoryRepository());
    const result = await service.getStressToleranceRange(CLIENT, USER, '2026-01-01', '2027-01-01');
    expect(result).toHaveLength(366);
    expect(result[0].date).toBe('2026-01-01');
    expect(result[365].date).toBe('2027-01-01');
  });

  it.each([
    ['G3 GW: 367 Tage', '2026-01-01', '2027-01-02'],
    ['G4 from nach to', '2026-12-08', '2026-12-07'],
    ['G5 ungültiges Datum', '2026-02-30', '2026-03-01'],
  ])('%s → 400', async (_id, from, to) => {
    const service = new LoadHistoryService(new FakeLoadHistoryRepository());
    await expect(service.getStressToleranceRange(CLIENT, USER, from, to)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('G7 (R4): fragt nur Daten des angemeldeten Nutzers ab', async () => {
    const repo = new FakeLoadHistoryRepository();
    await new LoadHistoryService(repo).getStressToleranceRange(CLIENT, USER, '2026-12-07', '2026-12-07');
    expect(repo.findRatingsByUser).toHaveBeenCalledWith(USER, expect.any(Date), CLIENT);
    expect(repo.findOccurrencesByUser).toHaveBeenCalledWith(USER, CLIENT);
  });
});

describe('LoadHistoryService.getLoadHistory (G6)', () => {
  it('G6: liefert nur Punkte im Zeitraum (geändert in #203: Mittelwert statt letzter Wert)', async () => {
    const repo = new FakeLoadHistoryRepository([
      { eventId: 'sport', grade: 3, ratedAt: new Date('2026-11-30T10:00:00+01:00') },
      {
        eventId: 'sport',
        grade: 4,
        ratedAt: new Date('2026-12-07T10:00:00+01:00'),
        occurrenceId: 'T1',
        occurrenceEnd: new Date('2026-12-07T09:00:00+01:00'),
      },
    ]);
    const result = await new LoadHistoryService(repo).getLoadHistory(CLIENT, USER, '2026-12-01', '2026-12-07');
    // (-30 + -40) / 2 = -35
    expect(result).toEqual([{ eventId: 'sport', points: [{ ratedAt: '2026-12-07T09:00:00.000Z', value: -35 }] }]);
  });
});
