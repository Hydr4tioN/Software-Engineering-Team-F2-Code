import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { isoWeekday } from "./stress-tolerance.day";
import { LoadHistoryRepository } from "../load-history/load-history.repository";
import { currentLoadValues } from "../load-history/load-history.policy";
import {
  DayOccurrence,
  StressToleranceDataSource,
} from "./stress-tolerance.types";

/**
 * Adapter: die einzige Stelle im Modul, die Supabase-Tabellen kennt.
 * Ändert sich das Datenmodell (#202, #201), wird nur diese Datei angepasst.
 */
@Injectable()
export class SupabaseStressToleranceDataSource implements StressToleranceDataSource {
  constructor(private readonly loadHistory: LoadHistoryRepository) {}

  async findOccurrencesForDay(
    client: any,
    userId: string,
    date: string,
  ): Promise<DayOccurrence[]> {
    // Einmalige Termine an diesem Datum ODER wöchentliche Termine an diesem Wochentag
    const { data, error } = await client
      .from("event_occurrences")
      .select("id, event_id, start_time, end_time, events(id, name, type)")
      .eq("user_id", userId)
      .or(
        `event_date.eq.${date},and(repeat.eq.true,weekday.eq.${isoWeekday(date)})`,
      );

        if (error) {
      console.error("[stress-tolerance] Supabase-Fehler:", error);
      throw new InternalServerErrorException(
        "Die Termine für die Stresstoleranz konnten nicht geladen werden.",
      );
    }

    return (data ?? []).map((row: any) => ({
      occurrenceId: row.id,
      eventId: row.event_id,
      eventName: row.events?.name ?? "",
      // TODO(#201): Spalte is_static gibt es in der DB noch nicht → vorerst nie statisch
      isStatic: row.events?.type === "statisch",
      startTime: row.start_time,
      endTime: row.end_time,
    }));
  }

  async findLoadValues(
    client: any,
    userId: string,
    eventIds: string[],
  ): Promise<Map<string, number>> {
    // Aktuell gültiger Wert je Ereignis aus der Belastungshistorie (#240)
    const now = new Date();
    const ratings = await this.loadHistory.findRatingsByUser(userId, now, client);
    const values = currentLoadValues(ratings, now);
    return new Map([...values].filter(([eventId]) => eventIds.includes(eventId)));
  }
}
