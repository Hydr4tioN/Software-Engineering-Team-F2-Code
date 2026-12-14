import { PostgrestError } from '@supabase/supabase-js';
import { EventType } from '../domain/entities/event-occurrence.entity';

export interface EventRow {
  id: string;
  name: string;
  type: EventType;
  created_at: string | null;
}

export type EventSummaryRow = Pick<EventRow, 'id' | 'type'>;
export type SelectableEventRow = Pick<EventRow, 'id' | 'name' | 'type'>;

export interface EventOccurrenceRow {
  id: string;
  event_id: string;
  user_id: string;
  event_date: string | null;
  weekday: number | null;
  start_time: string;
  end_time: string;
  repeat: boolean;
  load_value: number | null;
  created_at: string | null;
}

export type OccurrenceDomainRow = Omit<EventOccurrenceRow, 'created_at'>;

export interface EventWithOccurrencesRow extends EventRow {
  event_occurrences: EventOccurrenceRow[];
}

export interface SupabaseResult<T> {
  data: T | null;
  error: PostgrestError | null;
}