import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EventsService } from './events.service';
import { EventRepository } from '../domain/event.repository';
import { EventOccurrence } from '../domain/entities/event-occurrence.entity';
import { LoadHistoryRepository } from '../../load-history/load-history.repository';
import { HistoryOccurrence, LoadRating, NewLoadRating } from '../../load-history/load-history.types';

/**
 * #203 Gruppe C – EventsService.rateOccurrence (Risiken R4, R5).
 * Testfall-Tabelle: Kommentar „Testfälle (vor dem Code)“ in Issue #203.
 * Termin T: Mo 14.12.2026, 10:00–11:00 (Berlin), Schätzung beim Anlegen mit Grad 3.
 */

const CLIENT = {};
const USER = 'user-1';
const NOW = new Date('2026-12-14T11:30:00+01:00');

/** Fake der Belastungshistorie: gespeicherte Bewertungen sind danach auch lesbar. */
class FakeLoadHistoryRepository implements LoadHistoryRepository {
  appended: NewLoadRating[] = [];
  /** Abweichung der Datenbank-Uhr zur Server-Uhr (rated_at setzt die Datenbank). */
  dbClockAheadMs = 0;
  ratings: LoadRating[] = [
    { eventId: 'sport', grade: 3, ratedAt: new Date('2026-12-01T10:00:00+01:00') },
  ];
  occurrences: HistoryOccurrence[] = [
    {
      occurrenceId: 'T1',
      eventId: 'sport',
      isStatic: false,
      eventDate: '2026-12-14',
      weekday: null,
      createdAt: new Date('2026-12-01T10:00:00+01:00'),
    },
  ];

  async append(rating: NewLoadRating): Promise<void> {
    this.appended.push(rating);
    this.ratings.push({ ...rating, ratedAt: new Date(NOW.getTime() + this.dbClockAheadMs) });
  }

  async findRatingsByUser(_userId: string, until: Date): Promise<LoadRating[]> {
    return this.ratings.filter((r) => r.ratedAt.getTime() < until.getTime());
  }

  async findOccurrencesByUser(): Promise<HistoryOccurrence[]> {
    return this.occurrences;
  }

  async hasRating(): Promise<boolean> {
    return true;
  }
}

function setup(ownerId = USER) {
  const history = new FakeLoadHistoryRepository();
  const occurrence = new EventOccurrence('sport', ownerId, '10:00', '11:00', '2026-12-14', null, 3, 'T1');
  const events = {
    findOccurrenceById: async (id: string) => (id === 'T1' ? occurrence : null),
  } as unknown as EventRepository;
  return { service: new EventsService(events, history), history };
}

describe('#203 C – EventsService.rateOccurrence', () => {
  it('C1 ÄK gültig: speichert die Bewertung mit Terminende und liefert den neuen Wert', async () => {
    const { service, history } = setup();

    const result = await service.rateOccurrence(CLIENT, USER, 'T1', { date: '2026-12-14', grade: 1 }, NOW);

    expect(history.appended).toEqual([
      {
        userId: USER,
        eventId: 'sport',
        occurrenceId: 'T1',
        grade: 1,
        occurrenceEnd: new Date('2026-12-14T10:00:00Z'),
      },
    ]);
    expect(result).toEqual({ eventId: 'sport', value: -15 }); // (-30 + 0) / 2
  });

  it('C1b Datenbank-Uhr geht vor: die neue Bewertung zählt trotzdem', async () => {
    const { service, history } = setup();
    history.dbClockAheadMs = 5000;

    const result = await service.rateOccurrence(CLIENT, USER, 'T1', { date: '2026-12-14', grade: 1 }, NOW);

    expect(result.value).toBe(-15);
  });

  it('C1c Korrektur im Fenster: nur die letzte Bewertung zählt', async () => {
    const { service, history } = setup();
    await service.rateOccurrence(CLIENT, USER, 'T1', { date: '2026-12-14', grade: 1 }, NOW);
    history.dbClockAheadMs = 60000;

    const result = await service.rateOccurrence(CLIENT, USER, 'T1', { date: '2026-12-14', grade: 5 }, NOW);

    expect(result.value).toBe(-40); // (-30 + -50) / 2
  });

  it.each([
    ['C2 GW Grad 0', 0],
    ['C3 GW Grad 6', 6],
    ['C4 ÄK keine ganze Zahl', 2.5],
  ])('%s → 400, nichts gespeichert', async (_id, grade) => {
    const { service, history } = setup();

    await expect(
      service.rateOccurrence(CLIENT, USER, 'T1', { date: '2026-12-14', grade }, NOW),
    ).rejects.toThrow(BadRequestException);
    expect(history.appended).toEqual([]);
  });

  it.each([
    ['C5 ÄK Termin unbekannt', 'unbekannt', USER],
    ['C6 ÄK Termin eines anderen Nutzers', 'T1', 'user-2'],
  ])('%s → 404, nichts gespeichert', async (_id, occurrenceId, ownerId) => {
    const { service, history } = setup(ownerId);

    await expect(
      service.rateOccurrence(CLIENT, USER, occurrenceId, { date: '2026-12-14', grade: 1 }, NOW),
    ).rejects.toThrow(NotFoundException);
    expect(history.appended).toEqual([]);
  });

  it('C7 GW 24 h abgelaufen → 400, nichts gespeichert', async () => {
    const { service, history } = setup();
    const now = new Date('2026-12-15T11:00:00+01:00');

    await expect(
      service.rateOccurrence(CLIENT, USER, 'T1', { date: '2026-12-14', grade: 1 }, now),
    ).rejects.toThrow('24 Stunden');
    expect(history.appended).toEqual([]);
  });
});
