import { EventsService } from './events.service';
import { EventRepository } from './event.repository';

describe('EventsService - Ereignis löschen (#192)', () => {
  it('sollte einen zukünftigen einmaligen Termin löschen', async () => {
    const fakeRepo = {
      findOccurrenceById: jest.fn().mockResolvedValue({
        id: 'occ-1',
        user_id: 'user-1',
        event_date: '2099-12-10',
        start_time: '10:00',
        end_time: '12:00',
        repeat: false,
      }),
      deleteOccurrence: jest.fn().mockResolvedValue(undefined),
    };

    const service = new EventsService(
      fakeRepo as unknown as EventRepository,
    );

    const dummyClient = {};

    await service.deleteOccurrence(
      dummyClient,
      'user-1',
      'occ-1',
      '2099-12-10',
    );

    expect(fakeRepo.deleteOccurrence).toHaveBeenCalled();
  });
});