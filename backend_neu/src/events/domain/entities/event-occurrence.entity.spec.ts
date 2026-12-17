import { EventOccurrence } from './event-occurrence.entity';
import { DomainError } from '../errors/domain.error';

describe('EventOccurrence Entity', () => {
  it('sollte einen gültigen Termin mit einem bestimmten Datum erstellen', () => {
    const occurrence = new EventOccurrence(
      'event-1',
      'user-1',
      '10:00',
      '12:00',
      '2026-11-20',
      null,
    );

    expect(occurrence.isRepeat).toBe(false);
    expect(occurrence.getTargetWeekday()).toBe(5); // Freitag
  });

  it('sollte einen gültigen wiederholenden wöchentlichen Termin erstellen', () => {
    const occurrence = new EventOccurrence(
      'event-1',
      'user-1',
      '10:00',
      '12:00',
      null,
      3,
    );

    expect(occurrence.isRepeat).toBe(true);
    expect(occurrence.getTargetWeekday()).toBe(3); // Mittwoch
  });

  it('sollte einen DomainError werfen, wenn die Startzeit nach der Endzeit liegt', () => {
    expect(() => {
      new EventOccurrence('event-1', 'user-1', '14:00', '12:00', '2026-11-20', null);
    }).toThrow(DomainError);
  });

  it('sollte einen DomainError werfen, wenn Startzeit und Endzeit gleich sind (Grenzwert)', () => {
    expect(() => {
      new EventOccurrence('event-1', 'user-1', '10:00', '10:00', '2026-11-20', null);
    }).toThrow(DomainError);
  });

  it('sollte einen DomainError werfen, wenn sowohl Datum als auch Wochentag angegeben sind', () => {
    expect(() => {
      new EventOccurrence('event-1', 'user-1', '10:00', '12:00', '2026-11-20', 3);
    }).toThrow(DomainError);
  });

  it('sollte einen DomainError werfen, wenn weder Datum noch Wochentag angegeben sind', () => {
    expect(() => {
      new EventOccurrence('event-1', 'user-1', '10:00', '12:00', null, null);
    }).toThrow(DomainError);
  });

  it('sollte einen DomainError werfen, wenn das Zeitformat ungültig ist', () => {
    expect(() => {
      new EventOccurrence('event-1', 'user-1', '9:00', '12:00', '2026-11-20', null);
    }).toThrow(DomainError);
  });

  it.each([0, 8, 2.5])(
    'sollte einen DomainError werfen, wenn der Wochentag ungültig ist (%s)',
    (invalidWeekday) => {
      expect(() => {
        new EventOccurrence('event-1', 'user-1', '10:00', '12:00', null, invalidWeekday);
      }).toThrow(DomainError);
    },
  );

  it.each([1, 7])(
    'sollte die gültigen Wochentags-Grenzwerte 1 und 7 akzeptieren (%s)',
    (validWeekday) => {
      const occurrence = new EventOccurrence(
        'event-1',
        'user-1',
        '10:00',
        '12:00',
        null,
        validWeekday,
      );
      expect(occurrence.weekday).toBe(validWeekday);
    },
  );

  it('sollte einen DomainError werfen, wenn das Kalenderdatum nicht existiert (z. B. 2026-02-31)', () => {
    expect(() => {
      new EventOccurrence('event-1', 'user-1', '10:00', '12:00', '2026-02-31', null);
    }).toThrow(DomainError);
  });

  it('sollte einen DomainError werfen, wenn eventId oder userId leer ist', () => {
    expect(() => {
      new EventOccurrence('   ', 'user-1', '10:00', '12:00', '2026-11-20', null);
    }).toThrow(DomainError);

    expect(() => {
      new EventOccurrence('event-1', '', '10:00', '12:00', '2026-11-20', null);
    }).toThrow(DomainError);
  });

  it.each([0, 6, 3.5])(
    'sollte einen DomainError werfen, wenn loadValue außerhalb von 1..5 liegt (%s)',
    (invalidLoad) => {
      expect(() => {
        new EventOccurrence(
          'event-1',
          'user-1',
          '10:00',
          '12:00',
          '2026-11-20',
          null,
          invalidLoad,
        );
      }).toThrow(DomainError);
    },
  );

  describe('EventOccurrence.create', () => {
    it('setzt loadValue für statische Ereignisse immer auf 3', () => {
      const occurrence = EventOccurrence.create({
        eventId: 'ev-static',
        userId: 'user-1',
        eventType: 'statisch',
        startTime: '08:00',
        endTime: '10:00',
        eventDate: '2026-11-20',
        requestedLoadValue: 5,
      });

      expect(occurrence.loadValue).toBe(3);
    });

    it('übernimmt requestedLoadValue für normale Ereignisse (oder null)', () => {
      const withLoad = EventOccurrence.create({
        eventId: 'ev-1',
        userId: 'user-1',
        eventType: 'normal',
        startTime: '08:00',
        endTime: '10:00',
        eventDate: '2026-11-20',
        requestedLoadValue: 4,
      });
      const withoutLoad = EventOccurrence.create({
        eventId: 'ev-1',
        userId: 'user-1',
        eventType: 'normal',
        startTime: '08:00',
        endTime: '10:00',
        eventDate: '2026-11-20',
      });

      expect(withLoad.loadValue).toBe(4);
      expect(withoutLoad.loadValue).toBeNull();
    });
  });

  describe('ensureCanBeDeleted', () => {
    it('prüft das Terminende zeitzonensicher in Europe/Berlin (Sommerzeit UTC+2)', () => {
      const occurrence = new EventOccurrence(
        'event-1',
        'user-1',
        '10:00',
        '12:00',
        '2026-07-10',
        null,
        null,
        'occ-1',
      );

      // 11:59 Uhr in Berlin -> noch nicht abgeschlossen
      expect(() =>
        occurrence.ensureCanBeDeleted(
          '2026-07-10',
          new Date('2026-07-10T09:59:00Z'),
        ),
      ).not.toThrow();

      // 12:00 Uhr in Berlin (Grenzwert) -> abgeschlossen
      expect(() =>
        occurrence.ensureCanBeDeleted(
          '2026-07-10',
          new Date('2026-07-10T10:00:00Z'),
        ),
      ).toThrow(DomainError);
    });

    it('lehnt wiederkehrende Termine und abweichendes Datum ab', () => {
      const recurring = new EventOccurrence(
        'event-1',
        'user-1',
        '10:00',
        '12:00',
        null,
        2,
      );
      const single = new EventOccurrence(
        'event-1',
        'user-1',
        '10:00',
        '12:00',
        '2026-07-10',
        null,
      );
      const beforeEnd = new Date('2026-07-10T08:00:00Z');

      expect(() => recurring.ensureCanBeDeleted('2026-07-10', beforeEnd)).toThrow(
        DomainError,
      );
      expect(() => single.ensureCanBeDeleted('2026-07-11', beforeEnd)).toThrow(
        DomainError,
      );
    });
  });
});