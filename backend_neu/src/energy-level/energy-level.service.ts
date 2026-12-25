import { Injectable } from '@nestjs/common';
import { daysInRange } from '../load-history/date-range';
import { EnergyLevelRepository } from './energy-level.repository';
import { DailyEnergyLevel } from './energy-level.types';

/** Energielevel-Verlauf (#264): prüft den Zeitraum und liefert einen Eintrag pro Tag. */
@Injectable()
export class EnergyLevelService {
  constructor(private readonly repo: EnergyLevelRepository) {}

  async getEnergyLevels(
    client: unknown,
    userId: string,
    from: string,
    to: string,
  ): Promise<DailyEnergyLevel[]> {
    const days = daysInRange(from, to);
    const levels = await this.repo.findByUser(userId, from, to, client);
    const valueByDate = new Map(levels.map((level) => [level.date, level.value]));
    // ?? statt ||, damit der Wert 0 nicht zu null wird
    return days.map((date) => ({ date, value: valueByDate.get(date) ?? null }));
  }
}
