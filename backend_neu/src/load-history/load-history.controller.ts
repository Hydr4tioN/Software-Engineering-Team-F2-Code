import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { LoadHistoryService } from './load-history.service';

/** Lesende Endpunkte für die Analytics-Diagramme (#238, #239). */
@Controller('api/analytics')
@UseGuards(SupabaseAuthGuard)
export class LoadHistoryController {
  constructor(private readonly loadHistoryService: LoadHistoryService) {}

  /** GET /api/analytics/stress-tolerance?from=2026-12-01&to=2026-12-07 */
  @Get('stress-tolerance')
  getStressTolerance(@Req() req: any, @Query('from') from: string, @Query('to') to: string) {
    return this.loadHistoryService.getStressToleranceRange(req.supabase, req.user.id, from, to);
  }

  /** GET /api/analytics/load-history?from=2026-12-01&to=2026-12-07 */
  @Get('load-history')
  getLoadHistory(@Req() req: any, @Query('from') from: string, @Query('to') to: string) {
    return this.loadHistoryService.getLoadHistory(req.supabase, req.user.id, from, to);
  }
}
