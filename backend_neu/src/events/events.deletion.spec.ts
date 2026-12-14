import { BadRequestException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { EventsService } from './application/events.service';
import { EventRepository } from './domain/event.repository';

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

    it('sollte einen abgeschlossenen Termin nicht löschen', async () => {
        const fakeRepo = {
            findOccurrenceById: jest.fn().mockResolvedValue({
                id: 'occ-1',
                user_id: 'user-1',
                event_date: '2020-12-10',
                start_time: '10:00',
                end_time: '12:00',
                repeat: false,
            }),
            deleteOccurrence: jest.fn(),
        };

        const service = new EventsService(
            fakeRepo as unknown as EventRepository,
        );

        await expect(
            service.deleteOccurrence(
                {},
                'user-1',
                'occ-1',
                '2020-12-10',
            ),
        ).rejects.toThrow(BadRequestException);

        expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
    });
    //3. Test 
    it('sollte einen Termin eines anderen Benutzers nicht löschen', async () => {
        const fakeRepo = {
            findOccurrenceById: jest.fn().mockResolvedValue({
                id: 'occ-1',
                user_id: 'user-2',
                event_date: '2099-12-10',
                start_time: '10:00',
                end_time: '12:00',
                repeat: false,
            }),
            deleteOccurrence: jest.fn(),
        };

        const service = new EventsService(
            fakeRepo as unknown as EventRepository,
        );

        await expect(
            service.deleteOccurrence(
                {},
                'user-1',
                'occ-1',
                '2099-12-10',
            ),
        ).rejects.toThrow(NotFoundException);

        expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
    });

    //4.Test 
    it('sollte einen Termin mit falschem Datum nicht löschen', async () => {
        const fakeRepo = {
            findOccurrenceById: jest.fn().mockResolvedValue({
                id: 'occ-1',
                user_id: 'user-1',
                event_date: '2099-12-10',
                start_time: '10:00',
                end_time: '12:00',
                repeat: false,
            }),
            deleteOccurrence: jest.fn(),
        };

        const service = new EventsService(
            fakeRepo as unknown as EventRepository,
        );

        await expect(
            service.deleteOccurrence(
                {},
                'user-1',
                'occ-1',
                '2099-12-11',
            ),
        ).rejects.toThrow(BadRequestException);

        expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
    });

    // 5. Test
    // 5. Test
    it('sollte einen Datenbankfehler beim Löschen melden', async () => {
        const fakeRepo = {
            findOccurrenceById: jest.fn().mockResolvedValue({
                id: 'occ-1',
                user_id: 'user-1',
                event_date: '2099-12-10',
                start_time: '10:00',
                end_time: '12:00',
                repeat: false,
            }),
            deleteOccurrence: jest.fn().mockRejectedValue(
                new InternalServerErrorException('Datenbankfehler'),
            ),
        };

        const service = new EventsService(
            fakeRepo as unknown as EventRepository,
        );

        await expect(
            service.deleteOccurrence(
                {},
                'user-1',
                'occ-1',
                '2099-12-10',
            ),
        ).rejects.toThrow(InternalServerErrorException);
    });

      // 6. Test
  it('sollte eine wiederkehrende Terminserie nicht löschen', async () => {
    const fakeRepo = {
      findOccurrenceById: jest.fn().mockResolvedValue({
        id: 'occ-1',
        user_id: 'user-1',
        event_date: null,
        weekday: 2,
        start_time: '10:00',
        end_time: '12:00',
        repeat: true,
      }),
      deleteOccurrence: jest.fn(),
    };

    const service = new EventsService(
      fakeRepo as unknown as EventRepository,
    );

    await expect(
      service.deleteOccurrence(
        {},
        'user-1',
        'occ-1',
        '2099-12-10',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(fakeRepo.deleteOccurrence).not.toHaveBeenCalled();
  });
});