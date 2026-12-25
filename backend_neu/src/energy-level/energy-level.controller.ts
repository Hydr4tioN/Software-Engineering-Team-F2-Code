import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { EnergyLevelService } from './energy-level.service';

/** Lesender Endpunkt für das Energielevel-Diagramm (#264). */
@Controller('api/analytics')
@UseGuards(SupabaseAuthGuard)
export class EnergyLevelController {
  constructor(private readonly energyLevelService: EnergyLevelService) {}

  /** GET /api/analytics/energy-levels?from=2026-12-08&to=2026-12-14 */
  @Get('energy-levels')
  getEnergyLevels(@Req() req: any, @Query('from') from: string, @Query('to') to: string) {
    return this.energyLevelService.getEnergyLevels(req.supabase, req.user.id, from, to);
  }
}
