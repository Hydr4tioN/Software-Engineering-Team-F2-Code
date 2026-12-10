import { Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { SupabaseEventRepository } from './supabase-event.repository';
import { EventRepository } from './event.repository';
import { LoadHistoryModule } from '../load-history/load-history.module';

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
