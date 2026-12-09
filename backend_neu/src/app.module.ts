import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config'; 
import { CheckinModule } from './checkin/checkin.module';
import { EventsModule } from './events/events.module';
import { CalendarModule } from './calender/calendar.module';
import { StressToleranceModule } from './stress-tolerance/stress-tolerance.module';
import { LoadHistoryModule } from './load-history/load-history.module';

@Module({
  imports: [
    ConfigModule.forRoot(), 
    CheckinModule,
    EventsModule,
    CalendarModule,
    StressToleranceModule,
    LoadHistoryModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
