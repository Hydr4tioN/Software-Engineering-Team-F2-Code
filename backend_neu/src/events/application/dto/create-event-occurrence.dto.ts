/**
 * DTO (Data Transfer Object) zum Übermitteln der Daten
 * für die Erstellung eines Event-Vorkommens.
 */
export class CreateEventOccurrenceDto {

  // Konkretes Datum des Events im Format YYYY-MM-DD.
  // Optional, da wiederkehrende Events stattdessen einen Wochentag verwenden.
  eventDate?: string;

  // Wochentag des Events (z. B. 1 = Montag, 7 = Sonntag).
  // Optional, da einmalige Events über ein konkretes Datum definiert werden.
  weekday?: number;

  // Startzeit des Events.
  startTime!: string;

  // Endzeit des Events.
  endTime!: string;

  // Belastungswert des Events.
  // Kann null sein, wenn kein Belastungswert angegeben wurde.
  loadValue!: number | null;
}
