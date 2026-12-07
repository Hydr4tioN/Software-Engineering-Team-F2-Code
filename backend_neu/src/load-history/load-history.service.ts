import { BadRequestException, Injectable } from '@nestjs/common';
import { isValidDate } from '../stress-tolerance/stress-tolerance.day';
import { addDays, dayEndBerlin, dayStartBerlin, daysBetweenInclusive } from './berlin-day';
import { loadHistoryPoints, stressToleranceForDay } from './load-history.policy';
import { LoadHistoryRepository } from './load-history.repository';
import { DailyStressTolerance, EventLoadHistory } from './load-history.types';

/** Höchstens so viele Tage pro Abfrage (#240). */
export const MAX_RANGE_DAYS = 366;

/** Application Service: prüft Eingaben, holt Daten über den Port, ruft die Policy auf. */
@Injectable()
export class LoadHistoryService {
  constructor(private readonly repo: LoadHistoryRepository) {}

  /** Stresstoleranz je Tag von from bis to (#239). */
  async getStressToleranceRange(
    client: unknown,
    userId: string,
    from: string,
    to: string,
  ): Promise<DailyStressTolerance[]> {
    const days = this.daysInRange(from, to);
    const [occurrences, ratings] = await Promise.all([
      this.repo.findOccurrencesByUser(userId, client),
      this.repo.findRatingsByUser(userId, dayEndBerlin(to), client),
    ]);
    return days.map((date) => ({
      date,
      value: stressToleranceForDay(date, occurrences, ratings),
    }));
  }

  /** Belastungsverlauf je Ereignis mit Punkten von from bis to (#238). */
  async getLoadHistory(
    client: unknown,
    userId: string,
    from: string,
    to: string,
  ): Promise<EventLoadHistory[]> {
    this.daysInRange(from, to);
    const start = dayStartBerlin(from).getTime();
    // alle Bewertungen bis zum Ende laden: der gültige Wert hängt auch von früheren ab
    const ratings = await this.repo.findRatingsByUser(userId, dayEndBerlin(to), client);
    return loadHistoryPoints(ratings)
      .map((history) => ({
        eventId: history.eventId,
        points: history.points.filter((p) => Date.parse(p.ratedAt) >= start),
      }))
      .filter((history) => history.points.length > 0);
  }

  private daysInRange(from: string, to: string): string[] {
    if (!from || !to || !isValidDate(from) || !isValidDate(to)) {
      throw new BadRequestException('Bitte from und to als gültiges Datum (YYYY-MM-DD) angeben.');
    }
    const count = daysBetweenInclusive(from, to);
    if (count < 1) {
      throw new BadRequestException('from darf nicht nach to liegen.');
    }
    if (count > MAX_RANGE_DAYS) {
      throw new BadRequestException(`Der Zeitraum darf höchstens ${MAX_RANGE_DAYS} Tage umfassen.`);
    }
    return Array.from({ length: count }, (_, i) => addDays(from, i));
  }
}
