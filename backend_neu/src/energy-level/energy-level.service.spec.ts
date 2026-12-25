import { BadRequestException } from '@nestjs/common';
import { EnergyLevelRepository } from './energy-level.repository';
import { EnergyLevelService } from './energy-level.service';
import { EnergyLevel } from './energy-level.types';

/** Testfälle A1–A8 aus Issue #264 (vor der Umsetzung festgelegt). */
class FakeEnergyLevelRepository implements EnergyLevelRepository {
  constructor(private readonly levels: EnergyLevel[] = []) {}

  findByUser = jest.fn(async () => this.levels);
}

const CLIENT = {};
const USER = 'user-1';

function load(levels: EnergyLevel[], from: string, to: string) {
  const service = new EnergyLevelService(new FakeEnergyLevelRepository(levels));
  return service.getEnergyLevels(CLIENT, USER, from, to);
}

describe('EnergyLevelService.getEnergyLevels (#264)', () => {
  it('A1: ein Eintrag pro Tag nach Datum, ohne Wert null', async () => {
    const result = await load([{ date: '2026-12-14', value: 70 }], '2026-12-08', '2026-12-14');
    expect(result).toEqual([
      { date: '2026-12-08', value: null },
      { date: '2026-12-09', value: null },
      { date: '2026-12-10', value: null },
      { date: '2026-12-11', value: null },
      { date: '2026-12-12', value: null },
      { date: '2026-12-13', value: null },
      { date: '2026-12-14', value: 70 },
    ]);
  });

  it('A2: GW Wert 0 bleibt 0 und wird nicht null', async () => {
    const result = await load([{ date: '2026-12-14', value: 0 }], '2026-12-14', '2026-12-14');
    expect(result).toEqual([{ date: '2026-12-14', value: 0 }]);
  });

  it.each([
    ['A3: from nach to', '2026-12-15', '2026-12-14'],
    ['A4: Datum gibt es nicht', '2026-02-30', '2026-03-01'],
    ['A5: from fehlt', undefined as unknown as string, '2026-12-14'],
    ['A7: GW 367 Tage', '2026-01-01', '2027-01-02'],
  ])('%s → 400', async (_name, from, to) => {
    await expect(load([], from, to)).rejects.toThrow(BadRequestException);
  });

  it('A6: GW 366 Tage sind erlaubt', async () => {
    expect(await load([], '2026-01-01', '2027-01-01')).toHaveLength(366);
  });

  it('A8: fragt nur Daten des angemeldeten Nutzers ab', async () => {
    const repo = new FakeEnergyLevelRepository();
    await new EnergyLevelService(repo).getEnergyLevels(CLIENT, USER, '2026-12-08', '2026-12-14');
    expect(repo.findByUser).toHaveBeenCalledWith(USER, '2026-12-08', '2026-12-14', CLIENT);
  });
});
