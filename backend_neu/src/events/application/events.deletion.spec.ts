import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { EventsService } from './events.service';
import { EventRepository } from '../domain/event.repository';
import { EventOccurrence } from '../domain/entities/event-occurrence.entity';
import { LoadHistoryRepository } from '../../load-history/load-history.repository';

describe('EventsService - Ereignis löschen (#192)', () => {
  const dummyClient = {};
  const dummyLoadHistory = {} as unknown as LoadHistoryRepository;
  const fixedNow = new Date('2026-12-14T12:00:00Z');

  function createService(fakeRepo: Partial<EventRepository>): EventsService {
    return new EventsService(
      fakeRepo as unknown as EventRepository,
      dummyLoadHistory,
    );
  }

  it('sollte einen zukünftigen einmaligen Termin löschen', async () => {
    const fakeRepo = {
      findOccurrenceById: jest
        .fn()
        .mockResolvedValue(
          new EventOccurrence(
            'ev-1',
            'user-1',
            '10:00',
            '12:00',
            '2099-12-10',
            null,
            null,
            'occ-1',
          ),
        ),
      deleteOccurrence: jest.fn().mockResolvedValue(true),
    };

    const service = createService(fakeRepo);

    await service.deleteOccurrence(
      dummyClient,
      'user-1',
      'occ-1',
      '2099-12-10',
      fixedNow,
    );

    expect(fakeRepo.deleteOccurrence).toHaveBeenCalledWith(
      'occ-1',
      'user-1',
      dummyClient,
    );
  });

  it('sollte einen abgeschlossenen Termin nicht löschen', async () => {
    const fakeRepo = {
      findOccurrenceById: jest
        .fn()
        .mockResolvedValue(
          new EventOccurrence(
            'ev-1',
            'user-1',
            '10:00',
            '12:00',
            '2020-12-10',
            null,
            null,
            'occ-1',
          ),
        ),
      deleteOccurrence: jest.fn(),
    };

    const service = createService(fakeRepo);

    await expect(
      service.deleteOccurrence(
        dummyClient,
        'user-1',
        'occ-1',
        '2020-12-10',
        fixedNow,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
  });

  it('sollte einen Termin eines anderen Benutzers nicht löschen', async () => {
    const fakeRepo = {
      findOccurrenceById: jest
        .fn()
        .mockResolvedValue(
          new EventOccurrence(
            'ev-1',
            'user-2',
            '10:00',
            '12:00',
            '2099-12-10',
            null,
            null,
            'occ-1',
          ),
        ),
      deleteOccurrence: jest.fn(),
    };

    const service = createService(fakeRepo);

    await expect(
      service.deleteOccurrence(
        dummyClient,
        'user-1',
        'occ-1',
        '2099-12-10',
        fixedNow,
      ),
    ).rejects.toThrow(NotFoundException);

    expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
  });

  it('sollte einen Termin mit falschem Datum nicht löschen', async () => {
    const fakeRepo = {
      findOccurrenceById: jest
        .fn()
        .mockResolvedValue(
          new EventOccurrence(
            'ev-1',
            'user-1',
            '10:00',
            '12:00',
            '2099-12-10',
            null,
            null,
            'occ-1',
          ),
        ),
      deleteOccurrence: jest.fn(),
    };

    const service = createService(fakeRepo);

    await expect(
      service.deleteOccurrence(
        dummyClient,
        'user-1',
        'occ-1',
        '2099-12-11',
        fixedNow,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
  });

  it('sollte einen Datenbankfehler beim Löschen melden', async () => {
    const fakeRepo = {
      findOccurrenceById: jest
        .fn()
        .mockResolvedValue(
          new EventOccurrence(
            'ev-1',
            'user-1',
            '10:00',
            '12:00',
            '2099-12-10',
            null,
            null,
            'occ-1',
          ),
        ),
      deleteOccurrence: jest
        .fn()
        .mockRejectedValue(new InternalServerErrorException('Datenbankfehler')),
    };

    const service = createService(fakeRepo);

    await expect(
      service.deleteOccurrence(
        dummyClient,
        'user-1',
        'occ-1',
        '2099-12-10',
        fixedNow,
      ),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('sollte eine wiederkehrende Terminserie nicht löschen', async () => {
    const fakeRepo = {
      findOccurrenceById: jest
        .fn()
        .mockResolvedValue(
          new EventOccurrence(
            'ev-1',
            'user-1',
            '10:00',
            '12:00',
            null,
            2,
            null,
            'occ-1',
          ),
        ),
      deleteOccurrence: jest.fn(),
    };

    const service = createService(fakeRepo);

    await expect(
      service.deleteOccurrence(
        dummyClient,
        'user-1',
        'occ-1',
        '2099-12-10',
        fixedNow,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
  });

  it('sollte NotFoundException werfen, wenn der Termin nicht existiert', async () => {
    const fakeRepo = {
      findOccurrenceById: jest.fn().mockResolvedValue(null),
      deleteOccurrence: jest.fn(),
    };

    const service = createService(fakeRepo);

    await expect(
      service.deleteOccurrence(
        dummyClient,
        'user-1',
        'occ-missing',
        '2099-12-10',
        fixedNow,
      ),
    ).rejects.toThrow(NotFoundException);

    expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
  });

  it('sollte NotFoundException werfen, wenn der Termin zwischenzeitlich bereits gelöscht wurde', async () => {
    const fakeRepo = {
      findOccurrenceById: jest
        .fn()
        .mockResolvedValue(
          new EventOccurrence(
            'ev-1',
            'user-1',
            '10:00',
            '12:00',
            '2099-12-10',
            null,
            null,
            'occ-1',
          ),
        ),
      deleteOccurrence: jest.fn().mockResolvedValue(false),
    };

    const service = createService(fakeRepo);

    await expect(
      service.deleteOccurrence(
        dummyClient,
        'user-1',
        'occ-1',
        '2099-12-10',
        fixedNow,
      ),
    ).rejects.toThrow(NotFoundException);
  });
});