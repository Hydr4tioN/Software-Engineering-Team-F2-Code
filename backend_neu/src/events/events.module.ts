import { Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './application/events.service';
import { SupabaseEventRepository } from './infrastructure/supabase-event.repository';
import { EventRepository } from './domain/event.repository';
import { LoadHistoryModule } from '../load-history/load-history.module';

/** Verbindet Port (`EventRepository`) per Dependency Injection mit dem Supabase-Adapter. */
@Module({
  imports: [LoadHistoryModule],
  controllers: [EventsController],
  providers: [
    EventsService,
    {
      provide: EventRepository,           
      useClass: SupabaseEventRepository,  
    },
  ],
})
export class EventsModule {}
