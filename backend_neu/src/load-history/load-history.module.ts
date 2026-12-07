import { Module } from '@nestjs/common';
import { LoadHistoryController } from './load-history.controller';
import { LoadHistoryRepository } from './load-history.repository';
import { LoadHistoryService } from './load-history.service';
import { SupabaseLoadHistoryRepository } from './supabase-load-history.repository';

/** Belastungshistorie (#240). Exportiert den Port für Events und Stresstoleranz. */
@Module({
  controllers: [LoadHistoryController],
  providers: [
    LoadHistoryService,
    { provide: LoadHistoryRepository, useClass: SupabaseLoadHistoryRepository },
  ],
  exports: [LoadHistoryRepository],
})
export class LoadHistoryModule {}
