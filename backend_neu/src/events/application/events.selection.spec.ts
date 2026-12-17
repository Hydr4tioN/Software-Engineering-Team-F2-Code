import { InternalServerErrorException } from '@nestjs/common';
import { EventsService } from './events.service';
import {
  EventRepository,
  SelectableEvent,
} from '../domain/event.repository';
import { LoadHistoryRepository } from '../../load-history/load-history.repository';

describe('EventsService - Auswahlmenü (#193)', () => {
  const dummyClient = {};
  const dummyLoadHistory = {} as unknown as LoadHistoryRepository;

  function createSetup(events: SelectableEvent[], error?: Error) {
    const findSelectableEvents = error
      ? jest.fn().mockRejectedValue(error)
      : jest.fn().mockResolvedValue(events);

    const fakeRepo = { findSelectableEvents };
    const service = new EventsService(
      fakeRepo as unknown as EventRepository,
      dummyLoadHistory,
    );

    return { service, fakeRepo };
  }

  it('trennt normale und statische Ereignisse', async () => {
    const { service, fakeRepo } = createSetup([
      { id: '1', name: 'Lehrveranstaltung', type: 'statisch' },
      { id: '2', name: 'Nebenjob', type: 'statisch' },
      { id: '3', name: 'Sport', type: 'normal' },
      { id: '4', name: 'Lernzeit', type: 'normal' },
    ]);

    const result = await service.findForSelection(dummyClient, 'test-user');

    expect(result.staticEvents).toEqual([
      { id: '1', name: 'Lehrveranstaltung' },
      { id: '2', name: 'Nebenjob' },
    ]);
    expect(result.normalEvents).toEqual([
      { id: '3', name: 'Sport' },
      { id: '4', name: 'Lernzeit' },
    ]);
    expect(fakeRepo.findSelectableEvents).toHaveBeenCalledWith(dummyClient);
  });

  it('gibt leere Listen zurück, wenn keine Ereignisse vorhanden sind', async () => {
    const { service } = createSetup([]);

    const result = await service.findForSelection(dummyClient, 'test-user');

    expect(result.staticEvents).toEqual([]);
    expect(result.normalEvents).toEqual([]);
  });

  it('leitet Datenbankfehler aus dem Repository weiter', async () => {
    const { service } = createSetup(
      [],
      new InternalServerErrorException(
        'Die Ereignisse konnten nicht geladen werden.',
      ),
    );

    await expect(
      service.findForSelection(dummyClient, 'test-user'),
    ).rejects.toThrow(InternalServerErrorException);
  });
});