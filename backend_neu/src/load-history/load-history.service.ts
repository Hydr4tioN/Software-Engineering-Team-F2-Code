import { Injectable } from '@nestjs/common';
import { dayEndBerlin, dayStartBerlin } from './berlin-day';
import { daysInRange } from './date-range';
import { loadHistoryPoints, stressToleranceForDay } from './load-history.policy';
import { LoadHistoryRepository } from './load-history.repository';
import { DailyStressTolerance, EventLoadHistory } from './load-history.types';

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
    const days = daysInRange(from, to);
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
    daysInRange(from, to);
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
}
