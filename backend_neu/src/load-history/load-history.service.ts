import { Injectable } from '@nestjs/common';
import { LoadHistoryRepository } from './load-history.repository';
import { DailyStressTolerance, EventLoadHistory } from './load-history.types';

/** Höchstens so viele Tage pro Abfrage (#240). */
export const MAX_RANGE_DAYS = 366;

/** Application Service: prüft Eingaben, holt Daten über den Port, ruft die Policy auf. */
@Injectable()
export class LoadHistoryService {
  constructor(private readonly repo: LoadHistoryRepository) {}

  async getStressToleranceRange(
    _client: unknown,
    _userId: string,
    _from: string,
    _to: string,
  ): Promise<DailyStressTolerance[]> {
    throw new Error('noch nicht implementiert (#240)');
  }

  async getLoadHistory(
    _client: unknown,
    _userId: string,
    _from: string,
    _to: string,
  ): Promise<EventLoadHistory[]> {
    throw new Error('noch nicht implementiert (#240)');
  }
}
