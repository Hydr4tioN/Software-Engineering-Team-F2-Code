
import { DomainError } from "../errors/domain.error";

// Definiert die möglichen Arten von Events.
export type EventType = 'statisch' | 'normal';

// Beschreibt alle erforderlichen und optionalen Daten
// für die Erstellung eines EventOccurrence.
export interface CreateEventOccurrenceProps {
  eventId: string;
  userId: string;
  eventType: EventType;
  startTime: string;
  endTime: string;
  eventDate?: string | null;
  weekday?: number | null;
  requestedLoadValue?: number | null;
}

export class EventOccurrence {

  // Gibt an, ob es sich um einen wiederkehrenden Termin handelt.
  public readonly isRepeat: boolean;

  // Konkretes Datum des Events oder null bei wiederkehrenden Events.
  public readonly eventDate: string | null;

  // Wochentag des Events (1 = Montag bis 7 = Sonntag).
  public readonly weekday: number | null;

  // Belastungswert des Events oder null, wenn kein Wert vorhanden ist.
  public readonly loadValue: number | null;

  // Fester Belastungswert für statische Events.
  private static readonly STATIC_LOAD_VALUE = 3;

  // Standard-Zeitzone für die Verarbeitung von Datum und Uhrzeit.
  private static readonly DEFAULT_TIME_ZONE = 'Europe/Berlin';

  constructor(
    public readonly eventId: string,
    public readonly userId: string,
    public readonly startTime: string,
    public readonly endTime: string,
    eventDate?: string | null,
    weekday?: number | null,
    loadValue?: number | null,
    public readonly id?: string,
  ) {
    // Entfernt überflüssige Leerzeichen und setzt einen leeren Wert auf null.
    this.eventDate = eventDate?.trim() || null;

    // Setzt nicht angegebene Werte auf null.
    this.weekday = weekday ?? null;
    this.loadValue = loadValue ?? null;

    // Ein Event gilt als wiederkehrend, wenn ein Wochentag angegeben ist.
    this.isRepeat = this.weekday !== null;

    // Überprüft direkt nach der Initialisierung alle Domain-Regeln.
    this.validate();
  }

  /**
   * Erstellt eine neue EventOccurrence-Instanz.
   * Der Belastungswert wird abhängig vom Event-Typ festgelegt.
   */
  static create(props: CreateEventOccurrenceProps): EventOccurrence {

    // Statische Events erhalten immer den festen Belastungswert 3.
    // Normale Events verwenden den vom Benutzer angegebenen Wert.
    const resolvedLoadValue =
      props.eventType === 'statisch'
        ? EventOccurrence.STATIC_LOAD_VALUE
        : (props.requestedLoadValue ?? null);

    // Erstellt die Instanz mit den aufbereiteten Eigenschaften.
    return new EventOccurrence(
      props.eventId,
      props.userId,
      props.startTime,
      props.endTime,
      props.eventDate,
      props.weekday,
      resolvedLoadValue,
    );
  }

  /**
   * Überprüft den Zustand der Entity anhand der definierten Domain-Regeln.
   * Bei ungültigen Daten wird eine DomainError ausgelöst.
   */
  private validate(): void {

    // Ereignis-ID und Benutzer-ID dürfen nicht leer sein.
    if (!this.eventId?.trim() || !this.userId?.trim()) {
      throw new DomainError(
        'Ereignis-ID und Benutzer-ID dürfen nicht leer sein.',
      );
    }

    // Prüft, ob ein konkretes Datum vorhanden ist.
    const hasDate = this.eventDate !== null;

    // Es muss entweder ein konkretes Datum oder ein Wochentag angegeben sein,
    // aber niemals beides gleichzeitig oder keines von beiden.
    if (hasDate === this.isRepeat) {
      throw new DomainError('Bitte geben Sie entweder ein Datum oder einen Wochentag an.');
    }

    // Überprüft das Format des Datums (YYYY-MM-DD).
    if (hasDate && !/^\d{4}-\d{2}-\d{2}$/.test(this.eventDate!)) {
      throw new DomainError('Bitte geben Sie ein Datum im Format YYYY-MM-DD an.');
    }

    // Prüft, ob das angegebene Datum tatsächlich im Kalender existiert.
    if (hasDate && !EventOccurrence.isValidCalendarDate(this.eventDate!)) {
      throw new DomainError('Das angegebene Datum existiert nicht.');
    }

    // Der Wochentag muss eine ganze Zahl zwischen 1 (Montag) und 7 (Sonntag) sein.
    if (this.isRepeat && (!Number.isInteger(this.weekday) || this.weekday! < 1 || this.weekday! > 7)) {
      throw new DomainError('Der Wochentag muss zwischen 1 (Montag) und 7 (Sonntag) liegen.');
    }

    // Überprüft das Zeitformat (HH:mm) im 24-Stunden-Format.
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!timePattern.test(this.startTime) || !timePattern.test(this.endTime)) {
      throw new DomainError('Die Uhrzeit muss im Format HH:mm angegeben werden.');
    }

    // Die Endzeit muss zeitlich nach der Startzeit liegen.
    if (this.startTime >= this.endTime) {
      throw new DomainError('Die Endzeit muss nach der Startzeit liegen.');
    }

    // Der Belastungswert muss eine ganze Zahl zwischen 1 und 5 sein,
    // sofern ein Wert angegeben wurde.
    if (
      this.loadValue !== null &&
      (!Number.isInteger(this.loadValue) || this.loadValue < 1 || this.loadValue > 5)
    ) {
      throw new DomainError(
        'Die Belastung muss eine ganze Zahl zwischen 1 und 5 sein.',
      );
    }
  }

  /**
   * Ermittelt den Wochentag des Events.
   * Bei einmaligen Events wird der Wochentag aus dem Datum berechnet.
   * Bei wiederkehrenden Events wird der gespeicherte Wochentag zurückgegeben.
   */
  getTargetWeekday(): number {
    if (this.eventDate) {

      // Ermittelt den Wochentag anhand des UTC-Datums.
      const day = new Date(`${this.eventDate}T00:00:00Z`).getUTCDay();

      // JavaScript verwendet 0 für Sonntag.
      // Für die ISO-Wochentagszählung wird Sonntag als 7 zurückgegeben.
      return day === 0 ? 7 : day;
    }

    // Bei wiederkehrenden Events ist der Wochentag bereits vorhanden.
    return this.weekday!;
  }

  /**
   * Formatiert ein Datum entsprechend der angegebenen Zeitzone.
   * Das Ergebnis wird im Format YYYY-MM-DDTHH:mm zurückgegeben.
   */
  private static formatDateTimeInZone(date: Date, timeZone: string): string {

    // Wandelt das Datum in die gewünschte Zeitzone um
    // und zerlegt es in einzelne Bestandteile.
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);

    // Sucht den jeweiligen Wert anhand seines Bestandteils.
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '';

    // Behandelt den Sonderfall, dass die Stunde als 24 ausgegeben wird.
    const hour = get('hour') === '24' ? '00' : get('hour');

    // Setzt alle Bestandteile zum gewünschten Datums- und Zeitformat zusammen.
    return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
  }

  /**
   * Überprüft, ob ein Datum tatsächlich existiert.
   * Ungültige Kalenderdaten wie der 30. Februar werden erkannt.
   */
  private static isValidCalendarDate(dateStr: string): boolean {

    // Zerlegt das Datum in Jahr, Monat und Tag.
    const [year, month, day] = dateStr.split('-').map(Number);

    // Erstellt ein UTC-Datum. Dabei können ungültige Datumswerte
    // automatisch auf einen anderen Kalendertag verschoben werden.
    const date = new Date(Date.UTC(year, month - 1, day));

    // Vergleicht die ursprünglichen Werte mit den Werten des erzeugten Datums.
    // Stimmen sie überein, ist das Kalenderdatum gültig.
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }

  /**
   * Überprüft, ob ein Event gelöscht werden darf.
   * Wiederkehrende und bereits abgeschlossene Events können nicht gelöscht werden.
   *
   * @param requestedDate - Das Datum, für das die Löschung angefordert wird.
   * @param now - Aktueller Zeitpunkt, standardmäßig das aktuelle Datum und die aktuelle Uhrzeit.
   * @param timeZone - Zeitzone für den Zeitvergleich, standardmäßig Europe/Berlin.
   */
  ensureCanBeDeleted(
    requestedDate: string,
    now: Date = new Date(),
    timeZone: string = EventOccurrence.DEFAULT_TIME_ZONE,
  ): void {

    // Wiederkehrende Events dürfen derzeit nicht gelöscht werden.
    if (this.isRepeat) {
      throw new DomainError(
        'Wiederkehrende Ereignisse können derzeit nicht gelöscht werden.',
      );
    }

    // Das angeforderte Datum muss mit dem Datum des Events übereinstimmen.
    if (!requestedDate || this.eventDate !== requestedDate) {
      throw new DomainError(
        'Das Datum stimmt nicht mit dem Ereignistermin überein.',
      );
    }

    // Erstellt den lokalen Endzeitpunkt des Events.
    const eventEndLocal = `${this.eventDate}T${this.endTime}`;

    // Ermittelt den aktuellen Zeitpunkt in der angegebenen Zeitzone.
    const currentLocal = EventOccurrence.formatDateTimeInZone(now, timeZone);

    // Ein Event darf nicht mehr gelöscht werden, wenn seine Endzeit
    // bereits erreicht oder überschritten wurde.
    if (currentLocal >= eventEndLocal) {
      throw new DomainError(
        'Abgeschlossene Ereignisse können nicht gelöscht werden.',
      );
    }
  }
}
