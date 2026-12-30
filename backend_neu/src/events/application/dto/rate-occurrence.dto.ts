/** Neubewertung einer Terminausführung (#203). */
export class RateOccurrenceDto {
  // Kalendertag der bewerteten Ausführung (YYYY-MM-DD).
  // Nötig, weil ein Wochentermin jede Woche neu bewertet werden kann.
  date!: string;

  // Belastungsgrad 1–5 (#202).
  grade!: number;
}
