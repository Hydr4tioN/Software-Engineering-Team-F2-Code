import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { STRESS_TOLERANCE, STRESS_TOLERANCE_HISTORY, } from "./stress-tolerance.constants";
import { isValidDate, loadValuesForDay, completedDateRange, occurrencesForDate, } from "./stress-tolerance.day";
import { calculateStressTolerance } from "./stress-tolerance.policy";
import { STRESS_TOLERANCE_DATA_SOURCE } from "./stress-tolerance.types";
import type {
  StressToleranceDataSource,
  StressToleranceResult,
  DailyLoadValues,
  EventLoadValues,
  StressToleranceHistoryResult,
} from "./stress-tolerance.types";

/**
 * Application Service: koordiniert nur.
 * Daten holen (Port) → Belastungswerte zuordnen → Policy aus #198 aufrufen.
 */
@Injectable()
export class StressToleranceService {
  constructor(
    @Inject(STRESS_TOLERANCE_DATA_SOURCE)
    private readonly dataSource: StressToleranceDataSource,
  ) {}

  async getForDay(
    client: unknown,
    userId: string,
    date: string,
  ): Promise<StressToleranceResult> {
    if (!date || !isValidDate(date)) {
      throw new BadRequestException(
        "Bitte ein gültiges Datum im Format YYYY-MM-DD angeben.",
      );
    }

    const occurrences = await this.dataSource.findOccurrencesForDay(
      client,
      userId,
      date,
    );
    const eventIds = [...new Set(occurrences.map((o) => o.eventId))];
    const loadValues = eventIds.length
      ? await this.dataSource.findLoadValues(client, userId, eventIds)
      : new Map<string, number>();

    return {
      date,
      value: calculateStressTolerance(
        loadValuesForDay(occurrences, loadValues),
      ),
      max: STRESS_TOLERANCE.START,
      min: STRESS_TOLERANCE.MIN,
      consideredOccurrences: occurrences.length,
    };
  }

  async getHistory(
    client: unknown,
    userId: string,
    days: number = STRESS_TOLERANCE_HISTORY.DEFAULT_DAYS,
    now: Date = new Date(),
  ): Promise<StressToleranceHistoryResult> {
    if (
      !Number.isInteger(days) ||
      days < STRESS_TOLERANCE_HISTORY.MIN_DAYS ||
      days > STRESS_TOLERANCE_HISTORY.MAX_DAYS
    ) {
      throw new BadRequestException(
        `Bitte eine ganze Zahl zwischen ${STRESS_TOLERANCE_HISTORY.MIN_DAYS} und ${STRESS_TOLERANCE_HISTORY.MAX_DAYS} Tagen angeben.`,
      );
    }

    const dates = completedDateRange(days, now);
    const startDate = dates[0];
    const endDate = dates[dates.length - 1];

    const rangeOccurrences = await this.dataSource.findOccurrencesForRange(
      client,
      userId,
      startDate,
      endDate,
    );

    const eventIds = [...new Set(rangeOccurrences.map((o) => o.eventId))];
    const loadValuesByDate: DailyLoadValues = eventIds.length
      ? await this.dataSource.findLoadValuesForDates(
          client,
          userId,
          dates,
          eventIds,
        )
      : new Map();

    const entries = dates.map((date) => {
      const dayOccurrences = occurrencesForDate(rangeOccurrences, date);
      const dayLoadValues: EventLoadValues =
        loadValuesByDate.get(date) ?? new Map();

      return {
        date,
        value: calculateStressTolerance(
          loadValuesForDay(dayOccurrences, dayLoadValues),
        ),
        consideredOccurrences: dayOccurrences.length,
      };
    });

    return {
      startDate,
      endDate,
      max: STRESS_TOLERANCE.START,
      min: STRESS_TOLERANCE.MIN,
      entries,
    };
  }
}
