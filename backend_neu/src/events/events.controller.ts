import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { EventsService } from './application/events.service';
import { CreateEventOccurrenceDto } from './application/dto/create-event-occurrence.dto';
import { RateOccurrenceDto } from './application/dto/rate-occurrence.dto';

/** REST-Controller für Ereignisse und Termine (bewusst ohne Geschäftslogik). */
@Controller('api/events')
@UseGuards(SupabaseAuthGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get('selection')
  getSelection(@Req() req: any) {
    return this.eventsService.findForSelection(req.supabase, req.user.id);
  }

  @Post(':id/occurrences')
  addOccurrence(
    @Req() req: any,
    @Param('id') eventId: string,
    @Body() dto: CreateEventOccurrenceDto,
  ) {
    return this.eventsService.addOccurrence(
      req.supabase,
      req.user.id,
      eventId,
      dto,
    );
  }

  /** Belastungsgrad nach dem Termin neu bewerten (#203). */
  @Post('occurrences/:occurrenceId/ratings')
  rateOccurrence(
    @Req() req: any,
    @Param('occurrenceId') occurrenceId: string,
    @Body() dto: RateOccurrenceDto,
  ) {
    return this.eventsService.rateOccurrence(
      req.supabase,
      req.user.id,
      occurrenceId,
      dto,
    );
  }

  @Get()
  findAll(@Req() req: any) {
    return this.eventsService.findAll(req.supabase, req.user.id);
  }

  @Delete('occurrences/:occurrenceId')
  @HttpCode(204)
  deleteOccurrence(
    @Req() req: any,
    @Param('occurrenceId') occurrenceId: string,
    @Query('date') date: string,
  ) {
    return this.eventsService.deleteOccurrence(
      req.supabase,
      req.user.id,
      occurrenceId,
      date,
    );
  }
}