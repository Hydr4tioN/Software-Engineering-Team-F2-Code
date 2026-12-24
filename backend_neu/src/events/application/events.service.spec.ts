import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { EventsService } from './events.service';
import {
  EventOccurrenceRecord,
  EventRepository,
  EventSummary,
  EventWithOccurrencesRecord,
  SelectableEvent,
} from '../domain/event.repository';
import {
  EventOccurrence,
  EventType,
} from '../domain/entities/event-occurrence.entity';
import { LoadHistoryRepository } from '../../load-history/load-history.repository';
import {
  HistoryOccurrence,
  LoadRating,
  NewLoadRating,
} from '../../load-history/load-history.types';

class FakeEventRepository implements EventRepository {
  public existingEventIds = new Set<string>(['ev-1', 'ev-2', 'ev-static']);
  public eventTypes: Record<string, EventType> = { 'ev-static': 'statisch' };
  public occurrences: EventOccurrence[] = [];
  public selectableEvents: SelectableEvent[] = [];
  public savedCount = 0;

  async findEventById(eventId: string): Promise<EventSummary | null> {
    if (!this.existingEventIds.has(eventId)) return null;
    return { id: eventId, type: this.eventTypes[eventId] ?? 'normal' };
  }

  async findSelectableEvents(): Promise<SelectableEvent[]> {
    return this.selectableEvents;
  }

  async getOccurrencesByUser(userId: string): Promise<EventOccurrence[]> {
    return this.occurrences.filter((o) => o.userId === userId);
  }

  async saveOccurrence(
    occurrence: EventOccurrence,
  ): Promise<EventOccurrenceRecord> {
    this.occurrences.push(occurrence);
    this.savedCount++;
    return {
      id: `occ-${this.savedCount}`,
      event_id: occurrence.eventId,
      user_id: occurrence.userId,
      start_time: occurrence.startTime,
      end_time: occurrence.endTime,
      event_date: occurrence.eventDate,
      weekday: occurrence.weekday,
      repeat: occurrence.isRepeat,
      load_value: occurrence.loadValue,
    };
  }

  async findAllEvents(userId: string): Promise<EventWithOccurrencesRecord[]> {
    return [
      {
        id: 'ev-1',
        name: 'Sport',
        type: 'normal',
        created_at: null,
        event_occurrences: this.occurrences
          .filter((o) => o.userId === userId && o.eventId === 'ev-1')
          .map((o, index) => ({
            id: o.id ?? `occ-${index + 1}`,
            event_id: o.eventId,
            user_id: o.userId,
            event_date: o.eventDate,
            weekday: o.weekday,
            start_time: o.startTime,
            end_time: o.endTime,
            repeat: o.isRepeat,
            load_value: o.loadValue,
            created_at: null,
          })),
      },
    ];
  }

  async findOccurrenceById(): Promise<EventOccurrence | null> {
    return null;
  }

  async deleteOccurrence(): Promise<boolean> {
    return false;
  }
}

/** Fake für die Belastungshistorie (#240): merkt sich, welche Bewertungen geschrieben wurden. */
class FakeLoadHistoryRepository implements LoadHistoryRepository {
  public appended: NewLoadRating[] = [];
  public failAppend = false;
  public ratedEventIds = new Set<string>();

  async append(rating: NewLoadRating): Promise<void> {
    if (this.failAppend) throw new Error('DB nicht erreichbar');
    this.appended.push(rating);
  }

  async findRatingsByUser(): Promise<LoadRating[]> {
    return [];
  }

  async findOccurrencesByUser(): Promise<HistoryOccurrence[]> {
    return [];
  }

  async hasRating(_userId: string, eventId: string): Promise<boolean> {
    return this.ratedEventIds.has(eventId);
  }
}

describe('EventsService (with FakeEventRepository)', () => {
  let service: EventsService;
  let fakeRepo: FakeEventRepository;
  let fakeHistory: FakeLoadHistoryRepository;
  const dummyClient = {};

  beforeEach(() => {
    fakeRepo = new FakeEventRepository();
    fakeHistory = new FakeLoadHistoryRepository();
    service = new EventsService(fakeRepo, fakeHistory);
  });

  it('sollte einen gültigen Termin speichern', async () => {
    const result = await service.addOccurrence(dummyClient, 'user-1', 'ev-1', {
      eventDate: '2026-11-23',
      startTime: '10:00',
      endTime: '12:00',
    });

    expect(result.event_id).toBe('ev-1');
    expect(fakeRepo.savedCount).toBe(1);
  });

  it('sollte NotFoundException werfen, wenn das Ereignis nicht existiert', async () => {
    await expect(
      service.addOccurrence(dummyClient, 'user-1', 'unknown-id', {
        eventDate: '2026-11-23',
        startTime: '10:00',
        endTime: '12:00',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(fakeRepo.savedCount).toBe(0);
  });

  it('sollte BadRequestException werfen, wenn Domain-Regeln verletzt werden', async () => {
    await expect(
      service.addOccurrence(dummyClient, 'user-1', 'ev-1', {
        eventDate: '2026-11-23',
        startTime: '14:00',
        endTime: '12:00', // Endzeit vor Startzeit
      }),
    ).rejects.toThrow(BadRequestException);

    expect(fakeRepo.savedCount).toBe(0);
  });

  it('sollte ConflictException werfen, wenn sich der Termin überschneidet', async () => {
    fakeRepo.occurrences.push(
      new EventOccurrence('ev-1', 'user-1', '10:00', '12:00', '2026-11-23', null),
    );

    await expect(
      service.addOccurrence(dummyClient, 'user-1', 'ev-2', {
        eventDate: '2026-11-23',
        startTime: '11:00',
        endTime: '13:00',
      }),
    ).rejects.toThrow(ConflictException);

    expect(fakeRepo.savedCount).toBe(0);
  });

  it('sollte alle Ereignisse eines Benutzers über das Repository laden', async () => {
    const events = await service.findAll(dummyClient, 'user-1');

    expect(events).toHaveLength(1);
    expect(events[0].name).toBe('Sport');
  });

  it('sollte keinen Konflikt melden, wenn ein anderer Benutzer zur selben Zeit einen Termin hat', async () => {
    fakeRepo.occurrences.push(
      new EventOccurrence('ev-1', 'user-2', '10:00', '12:00', '2026-11-23', null),
    );

    const result = await service.addOccurrence(dummyClient, 'user-1', 'ev-1', {
      eventDate: '2026-11-23',
      startTime: '10:00',
      endTime: '12:00',
    });

    expect(result.user_id).toBe('user-1');
    expect(fakeRepo.savedCount).toBe(1);
  });

  it('sollte einen gültigen wöchentlichen Termin speichern', async () => {
    const result = await service.addOccurrence(dummyClient, 'user-1', 'ev-1', {
      weekday: 1,
      startTime: '08:00',
      endTime: '10:00',
    });

    expect(result.repeat).toBe(true);
    expect(result.weekday).toBe(1);
    expect(fakeRepo.savedCount).toBe(1);
  });
});

/** Testfälle I1–I4 (#240, R5): Termin anlegen schreibt die erste Bewertung. */
describe('EventsService.addOccurrence – erste Bewertung (#240)', () => {
  let service: EventsService;
  let fakeRepo: FakeEventRepository;
  let fakeHistory: FakeLoadHistoryRepository;
  const dummyClient = {};

  beforeEach(() => {
    fakeRepo = new FakeEventRepository();
    fakeHistory = new FakeLoadHistoryRepository();
    service = new EventsService(fakeRepo, fakeHistory);
  });

  it('I1: normales Ereignis speichert Termin und eine Bewertung', async () => {
    await service.addOccurrence(dummyClient, 'user-1', 'ev-1', {
      eventDate: '2026-12-07',
      startTime: '10:00',
      endTime: '11:00',
      loadValue: 4,
    });

    expect(fakeRepo.savedCount).toBe(1);
    expect(fakeHistory.appended).toEqual([
      { userId: 'user-1', eventId: 'ev-1', occurrenceId: 'occ-1', grade: 4 },
    ]);
  });

  it('I2: statisches Ereignis speichert Termin mit festem load_value 3 ohne Bewertung', async () => {
    const saved = await service.addOccurrence(
      dummyClient,
      'user-1',
      'ev-static',
      {
        eventDate: '2026-12-07',
        startTime: '10:00',
        endTime: '11:00',
        loadValue: 4,
      },
    );

    expect(saved.load_value).toBe(3);
    expect(fakeRepo.savedCount).toBe(1);
    expect(fakeHistory.appended).toEqual([]);
  });

  it('I3: bei Überschneidung 409 und keine Bewertung', async () => {
    fakeRepo.occurrences.push(
      new EventOccurrence('ev-2', 'user-1', '10:00', '12:00', '2026-12-07', null),
    );

    await expect(
      service.addOccurrence(dummyClient, 'user-1', 'ev-1', {
        eventDate: '2026-12-07',
        startTime: '11:00',
        endTime: '13:00',
        loadValue: 4,
      }),
    ).rejects.toThrow(ConflictException);

    expect(fakeHistory.appended).toEqual([]);
  });

  it('I4: scheitert das Speichern der Bewertung, kommt 500', async () => {
    fakeHistory.failAppend = true;
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(
      service.addOccurrence(dummyClient, 'user-1', 'ev-1', {
        eventDate: '2026-12-07',
        startTime: '10:00',
        endTime: '11:00',
        loadValue: 4,
      }),
    ).rejects.toThrow(InternalServerErrorException);

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

/** #203 Gruppe D (R3): nur der erste Termin eines Ereignisses schreibt eine Schätzung. */
describe('#203 D – EventsService.addOccurrence', () => {
  const dto = { eventDate: '2026-12-07', startTime: '10:00', endTime: '11:00' };
  let service: EventsService;
  let fakeRepo: FakeEventRepository;
  let fakeHistory: FakeLoadHistoryRepository;

  beforeEach(() => {
    fakeRepo = new FakeEventRepository();
    fakeHistory = new FakeLoadHistoryRepository();
    service = new EventsService(fakeRepo, fakeHistory);
  });

  it('D1 ÄK erstes Mal: Termin und Schätzung ohne Terminausführung', async () => {
    await service.addOccurrence({}, 'user-1', 'ev-1', { ...dto, loadValue: 3 });

    expect(fakeRepo.savedCount).toBe(1);
    expect(fakeHistory.appended).toHaveLength(1);
    expect(fakeHistory.appended[0].grade).toBe(3);
    expect(fakeHistory.appended[0].occurrenceEnd ?? null).toBeNull();
  });

  it('D2 ÄK schon bewertet: Termin gespeichert, keine Bewertung', async () => {
    fakeHistory.ratedEventIds.add('ev-1');

    await service.addOccurrence({}, 'user-1', 'ev-1', { ...dto, loadValue: 5 });

    expect(fakeRepo.savedCount).toBe(1);
    expect(fakeHistory.appended).toEqual([]);
  });

  // D3 (statisch → keine Bewertung) ist durch I2 abgedeckt.
});
