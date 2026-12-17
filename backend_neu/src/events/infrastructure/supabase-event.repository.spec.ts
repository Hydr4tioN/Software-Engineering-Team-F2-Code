import { InternalServerErrorException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseEventRepository } from './supabase-event.repository';
import { EventOccurrence } from '../domain/entities/event-occurrence.entity';

interface MockSupabaseResult<T> {
  data: T;
  error: { message: string } | null;
}

function createSelectEqMock<T>(result: MockSupabaseResult<T>) {
  const eq = jest.fn().mockResolvedValue(result);
  const select = jest.fn().mockReturnValue({ eq });
  const from = jest.fn().mockReturnValue({ select });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, select, eq };
}

function createSelectEqOrderMock<T>(result: MockSupabaseResult<T>) {
  const order = jest.fn().mockResolvedValue(result);
  const eq = jest.fn().mockReturnValue({ order });
  const select = jest.fn().mockReturnValue({ eq });
  const from = jest.fn().mockReturnValue({ select });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, select, eq, order };
}

function createSelectEqMaybeSingleMock<T>(result: MockSupabaseResult<T>) {
  const maybeSingle = jest.fn().mockResolvedValue(result);
  const eq = jest.fn().mockReturnValue({ maybeSingle });
  const select = jest.fn().mockReturnValue({ eq });
  const from = jest.fn().mockReturnValue({ select });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, select, eq, maybeSingle };
}

function createSelectEqEqMaybeSingleMock<T>(result: MockSupabaseResult<T>) {
  const maybeSingle = jest.fn().mockResolvedValue(result);
  const eqUser = jest.fn().mockReturnValue({ maybeSingle });
  const eqId = jest.fn().mockReturnValue({ eq: eqUser });
  const select = jest.fn().mockReturnValue({ eq: eqId });
  const from = jest.fn().mockReturnValue({ select });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, select, eqId, eqUser, maybeSingle };
}

function createSelectOrderMock<T>(result: MockSupabaseResult<T>) {
  const order = jest.fn().mockResolvedValue(result);
  const select = jest.fn().mockReturnValue({ order });
  const from = jest.fn().mockReturnValue({ select });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, select, order };
}

function createInsertSelectSingleMock<T>(result: MockSupabaseResult<T>) {
  const single = jest.fn().mockResolvedValue(result);
  const select = jest.fn().mockReturnValue({ single });
  const insert = jest.fn().mockReturnValue({ select });
  const from = jest.fn().mockReturnValue({ insert });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, insert, select, single };
}

function createDeleteMock<T>(result: MockSupabaseResult<T>) {
  const maybeSingle = jest.fn().mockResolvedValue(result);
  const select = jest.fn().mockReturnValue({ maybeSingle });
  const eqUser = jest.fn().mockReturnValue({ select });
  const eqId = jest.fn().mockReturnValue({ eq: eqUser });
  const deleteFn = jest.fn().mockReturnValue({ eq: eqId });
  const from = jest.fn().mockReturnValue({ delete: deleteFn });
  const client = { from } as unknown as SupabaseClient;

  return { client, from, deleteFn, eqId, eqUser, select, maybeSingle };
}

describe('SupabaseEventRepository', () => {
  let repository: SupabaseEventRepository;

  beforeEach(() => {
    repository = new SupabaseEventRepository();
  });

  describe('findEventById', () => {
    it('gibt EventSummary (id, type) zurück, wenn das Ereignis existiert', async () => {
      const { client, from, select, eq, maybeSingle } =
        createSelectEqMaybeSingleMock({
          data: { id: 'ev-1', type: 'normal' },
          error: null,
        });

      const result = await repository.findEventById('ev-1', client);

      expect(from).toHaveBeenCalledWith('events');
      expect(select).toHaveBeenCalledWith('id, type');
      expect(eq).toHaveBeenCalledWith('id', 'ev-1');
      expect(maybeSingle).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'ev-1', type: 'normal' });
    });

    it('gibt null zurück, wenn das Ereignis nicht existiert', async () => {
      const { client } = createSelectEqMaybeSingleMock({
        data: null,
        error: null,
      });

      const result = await repository.findEventById('ev-unknown', client);

      expect(result).toBeNull();
    });

    it('wirft InternalServerErrorException bei einem Supabase-Fehler', async () => {
      const { client } = createSelectEqMaybeSingleMock({
        data: null,
        error: { message: 'DB connection failed' },
      });

      await expect(repository.findEventById('ev-1', client)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('findSelectableEvents', () => {
    it('lädt Ereignisse alphabetisch sortiert aus der Tabelle events', async () => {
      const rows = [
        { id: 'ev-1', name: 'Arbeit', type: 'statisch' },
        { id: 'ev-2', name: 'Sport', type: 'normal' },
      ];
      const { client, from, select, order } = createSelectOrderMock({
        data: rows,
        error: null,
      });

      const result = await repository.findSelectableEvents(client);

      expect(from).toHaveBeenCalledWith('events');
      expect(select).toHaveBeenCalledWith('id, name, type');
      expect(order).toHaveBeenCalledWith('name', { ascending: true });
      expect(result).toEqual(rows);
    });

    it('wirft InternalServerErrorException bei einem Supabase-Fehler', async () => {
      const { client } = createSelectOrderMock({
        data: null,
        error: { message: 'Select failed' },
      });

      await expect(repository.findSelectableEvents(client)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('getOccurrencesByUser', () => {
    it('sollte eine gültige DB-Zeile korrekt in ein EventOccurrence-Objekt mappen', async () => {
      const { client, from, select, eq } = createSelectEqMock({
        data: [
          {
            id: 'occ-1',
            event_id: 'ev-1',
            user_id: 'user-1',
            event_date: '2026-11-20',
            weekday: null,
            start_time: '10:00:00',
            end_time: '12:00:00',
            repeat: false,
            load_value: 4,
          },
        ],
        error: null,
      });

      const result = await repository.getOccurrencesByUser('user-1', client);

      expect(from).toHaveBeenCalledWith('event_occurrences');
      expect(select.mock.calls[0][0]).toContain('event_id');
      expect(select.mock.calls[0][0]).toContain('user_id');
      expect(select.mock.calls[0][0]).toContain('load_value');
      expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
      expect(result).toHaveLength(1);
      expect(result[0]).toBeInstanceOf(EventOccurrence);
      expect(result[0].id).toBe('occ-1');
      expect(result[0].eventId).toBe('ev-1');
      expect(result[0].userId).toBe('user-1');
      expect(result[0].startTime).toBe('10:00');
      expect(result[0].endTime).toBe('12:00');
      expect(result[0].eventDate).toBe('2026-11-20');
      expect(result[0].loadValue).toBe(4);
    });

    it('sollte bei ungültigen DB-Zeilen eine InternalServerErrorException werfen statt sie still zu überspringen', async () => {
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const { client } = createSelectEqMock({
        data: [
          {
            id: 'occ-corrupt',
            event_id: 'ev-1',
            user_id: 'user-1',
            event_date: '2026-11-20',
            weekday: null,
            start_time: '14:00:00',
            end_time: '12:00:00', // Ungültig: Startzeit nach Endzeit
            repeat: false,
            load_value: 3,
          },
        ],
        error: null,
      });

      try {
        await expect(
          repository.getOccurrencesByUser('user-1', client),
        ).rejects.toThrow(InternalServerErrorException);
        expect(errorSpy).toHaveBeenCalled();
      } finally {
        errorSpy.mockRestore();
      }
    });

    it('wirft InternalServerErrorException bei einem Supabase-Fehler', async () => {
      const { client } = createSelectEqMock({
        data: null,
        error: { message: 'Query failed' },
      });

      await expect(
        repository.getOccurrencesByUser('user-1', client),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('saveOccurrence', () => {
    it('speichert das snake_case-Payload eines Einzeltermins korrekt in event_occurrences', async () => {
      const occurrence = new EventOccurrence(
        'ev-1',
        'user-1',
        '10:00',
        '12:00',
        '2026-11-20',
        null,
        4,
      );
      const insertedRow = {
        id: 'occ-new',
        event_id: 'ev-1',
        user_id: 'user-1',
        start_time: '10:00',
        end_time: '12:00',
        event_date: '2026-11-20',
        weekday: null,
        repeat: false,
        load_value: 4,
      };
      const { client, from, insert, select, single } =
        createInsertSelectSingleMock({
          data: insertedRow,
          error: null,
        });

      const result = await repository.saveOccurrence(occurrence, client);

      expect(from).toHaveBeenCalledWith('event_occurrences');
      expect(insert).toHaveBeenCalledWith({
        event_id: 'ev-1',
        user_id: 'user-1',
        start_time: '10:00',
        end_time: '12:00',
        event_date: '2026-11-20',
        weekday: null,
        repeat: false,
        load_value: 4,
      });
      expect(select).toHaveBeenCalledTimes(1);
      expect(single).toHaveBeenCalledTimes(1);
      expect(result).toEqual(insertedRow);
    });

    it('speichert das snake_case-Payload eines wiederkehrenden Termins mit weekday und repeat = true', async () => {
      const recurring = new EventOccurrence(
        'ev-static',
        'user-1',
        '08:00',
        '09:30',
        null,
        3,
        3,
      );
      const insertedRow = {
        id: 'occ-rec',
        event_id: 'ev-static',
        user_id: 'user-1',
        start_time: '08:00',
        end_time: '09:30',
        event_date: null,
        weekday: 3,
        repeat: true,
        load_value: 3,
      };
      const { client, insert } = createInsertSelectSingleMock({
        data: insertedRow,
        error: null,
      });

      const result = await repository.saveOccurrence(recurring, client);

      expect(insert).toHaveBeenCalledWith({
        event_id: 'ev-static',
        user_id: 'user-1',
        start_time: '08:00',
        end_time: '09:30',
        event_date: null,
        weekday: 3,
        repeat: true,
        load_value: 3,
      });
      expect(result).toEqual(insertedRow);
    });

    it('wirft InternalServerErrorException bei einem Supabase-Fehler', async () => {
      const occurrence = new EventOccurrence(
        'ev-1',
        'user-1',
        '10:00',
        '12:00',
        '2026-11-20',
        null,
        3,
      );
      const { client } = createInsertSelectSingleMock({
        data: null,
        error: { message: 'Insert failed' },
      });

      await expect(
        repository.saveOccurrence(occurrence, client),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('findAllEvents', () => {
    it('lädt alle Ereignisse inkl. Join auf event_occurrences für den Benutzer', async () => {
      const eventRows = [
        {
          id: 'ev-1',
          name: 'Vorlesung',
          type: 'normal',
          event_occurrences: [
            {
              id: 'occ-1',
              event_id: 'ev-1',
              user_id: 'user-1',
              event_date: '2026-11-20',
              weekday: null,
              start_time: '10:00:00',
              end_time: '12:00:00',
              repeat: false,
              load_value: 4,
            },
          ],
        },
      ];
      const { client, from, select, eq, order } = createSelectEqOrderMock({
        data: eventRows,
        error: null,
      });

      const result = await repository.findAllEvents('user-1', client);

      expect(from).toHaveBeenCalledWith('events');
      expect(select).toHaveBeenCalledWith('*, event_occurrences(*)');
      expect(eq).toHaveBeenCalledWith('event_occurrences.user_id', 'user-1');
      expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
      expect(result).toEqual(eventRows);
    });

    it('gibt ein leeres Array zurück, wenn Supabase null liefert', async () => {
      const { client } = createSelectEqOrderMock({
        data: null,
        error: null,
      });

      const result = await repository.findAllEvents('user-1', client);

      expect(result).toEqual([]);
    });

    it('wirft InternalServerErrorException bei einem Supabase-Fehler', async () => {
      const { client } = createSelectEqOrderMock({
        data: null,
        error: { message: 'Join query failed' },
      });

      await expect(repository.findAllEvents('user-1', client)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('findOccurrenceById', () => {
    it('lädt den Termin inkl. event_id und mappt ihn auf eine EventOccurrence-Entity', async () => {
      const { client, from, select, eqId, eqUser, maybeSingle } =
        createSelectEqEqMaybeSingleMock({
          data: {
            id: 'occ-1',
            event_id: 'ev-1',
            user_id: 'user-1',
            event_date: '2026-11-20',
            weekday: null,
            start_time: '10:00:00',
            end_time: '12:00:00',
            repeat: false,
            load_value: 3,
          },
          error: null,
        });

      const result = await repository.findOccurrenceById(
        'occ-1',
        'user-1',
        client,
      );

      expect(from).toHaveBeenCalledWith('event_occurrences');
      expect(select.mock.calls[0][0]).toContain('event_id');
      expect(select.mock.calls[0][0]).toContain('user_id');
      expect(select.mock.calls[0][0]).toContain('load_value');
      expect(eqId).toHaveBeenCalledWith('id', 'occ-1');
      expect(eqUser).toHaveBeenCalledWith('user_id', 'user-1');
      expect(maybeSingle).toHaveBeenCalledTimes(1);
      expect(result).toBeInstanceOf(EventOccurrence);
      expect(result?.id).toBe('occ-1');
      expect(result?.eventId).toBe('ev-1');
      expect(result?.userId).toBe('user-1');
      expect(result?.startTime).toBe('10:00');
      expect(result?.endTime).toBe('12:00');
      expect(result?.loadValue).toBe(3);
    });

    it('gibt null zurück, wenn kein Termin mit dieser ID existiert', async () => {
      const { client } = createSelectEqEqMaybeSingleMock({
        data: null,
        error: null,
      });

      const result = await repository.findOccurrenceById(
        'occ-missing',
        'user-1',
        client,
      );

      expect(result).toBeNull();
    });

    it('wirft InternalServerErrorException bei einem Supabase-Fehler', async () => {
      const { client } = createSelectEqEqMaybeSingleMock({
        data: null,
        error: { message: 'Lookup failed' },
      });

      await expect(
        repository.findOccurrenceById('occ-1', 'user-1', client),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('wirft InternalServerErrorException, wenn gespeicherte Termindaten ungültig sind', async () => {
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const { client } = createSelectEqEqMaybeSingleMock({
        data: {
          id: 'occ-bad',
          event_id: 'ev-1',
          user_id: 'user-1',
          event_date: null,
          weekday: null, // Ungültig: weder Datum noch Wochentag
          start_time: '10:00:00',
          end_time: '12:00:00',
          repeat: false,
          load_value: 3,
        },
        error: null,
      });

      try {
        await expect(
          repository.findOccurrenceById('occ-bad', 'user-1', client),
        ).rejects.toThrow(InternalServerErrorException);
        expect(errorSpy).toHaveBeenCalled();
      } finally {
        errorSpy.mockRestore();
      }
    });
  });

  describe('deleteOccurrence', () => {
    it('gibt true zurück, wenn ein Datensatz gelöscht wurde', async () => {
      const { client, from, deleteFn, eqId, eqUser, select, maybeSingle } =
        createDeleteMock({
          data: { id: 'occ-1' },
          error: null,
        });

      const result = await repository.deleteOccurrence(
        'occ-1',
        'user-1',
        client,
      );

      expect(from).toHaveBeenCalledWith('event_occurrences');
      expect(deleteFn).toHaveBeenCalledTimes(1);
      expect(eqId).toHaveBeenCalledWith('id', 'occ-1');
      expect(eqUser).toHaveBeenCalledWith('user_id', 'user-1');
      expect(select).toHaveBeenCalledWith('id');
      expect(maybeSingle).toHaveBeenCalledTimes(1);
      expect(result).toBe(true);
    });

    it('gibt false zurück, wenn kein passender Datensatz gefunden wurde', async () => {
      const { client } = createDeleteMock({
        data: null,
        error: null,
      });

      const result = await repository.deleteOccurrence(
        'occ-missing',
        'user-1',
        client,
      );

      expect(result).toBe(false);
    });

    it('wirft InternalServerErrorException bei einem Supabase-Fehler', async () => {
      const { client } = createDeleteMock({
        data: null,
        error: { message: 'Delete failed' },
      });

      await expect(
        repository.deleteOccurrence('occ-1', 'user-1', client),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });
});