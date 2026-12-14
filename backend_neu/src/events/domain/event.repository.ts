import { EventOccurrence } from './entities/event-occurrence.entity';

//  "Port" (Interface) 
export abstract class EventRepository {
  abstract checkEventExists(eventId: string, dbClient: any): Promise<boolean>;
  abstract getOccurrencesByUser(userId: string, dbClient: any): Promise<EventOccurrence[]>;
  abstract saveOccurrence(occurrence: EventOccurrence, dbClient: any): Promise<any>;
  abstract findAllEvents(userId: string, dbClient: any): Promise<any[]>;
  abstract findEventById(eventId: string, dbClient: any): Promise<{ id: string; type: string } | null>;
  
   // Ereignis löschen (#192)
  abstract findOccurrenceById(
    occurrenceId: string,
    userId: string,
    dbClient: any,
  ): Promise<any | null>;

  abstract deleteOccurrence(
    occurrenceId: string,
    userId: string,
    dbClient: any,
  ): Promise<void>;
}