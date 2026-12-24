import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { LoadHistoryRepository } from './load-history.repository';
import { HistoryOccurrence, LoadRating, NewLoadRating } from './load-history.types';

/**
 * Adapter (#240): die einzige Stelle, die die Tabelle load_ratings kennt.
 * Der Supabase-Client kommt aus dem Guard und arbeitet im Namen des Nutzers,
 * daher greifen die RLS-Policies (nur eigene Zeilen, kein UPDATE/DELETE).
 */
@Injectable()
export class SupabaseLoadHistoryRepository implements LoadHistoryRepository {
  async append(rating: NewLoadRating, supabase: any): Promise<void> {
    const { error } = await supabase.from('load_ratings').insert({
      user_id: rating.userId,
      event_id: rating.eventId,
      occurrence_id: rating.occurrenceId,
      grade: rating.grade,
      occurrence_end: rating.occurrenceEnd ? rating.occurrenceEnd.toISOString() : null, // #203
    });

    if (error) {
      console.error('[load-history] Supabase-Fehler beim Speichern:', error);
      throw new InternalServerErrorException('Die Bewertung konnte nicht gespeichert werden.');
    }
  }

  async findRatingsByUser(userId: string, until: Date, supabase: any): Promise<LoadRating[]> {
    const { data, error } = await supabase
      .from('load_ratings')
      .select('event_id, grade, rated_at, occurrence_id, occurrence_end')
      .eq('user_id', userId)
      .lt('rated_at', until.toISOString())
      .order('rated_at', { ascending: true });

    if (error) {
      console.error('[load-history] Supabase-Fehler beim Laden der Bewertungen:', error);
      throw new InternalServerErrorException('Die Belastungshistorie konnte nicht geladen werden.');
    }

    return (data ?? []).map((row: any) => ({
      eventId: row.event_id,
      grade: row.grade,
      ratedAt: new Date(row.rated_at),
      occurrenceId: row.occurrence_id ?? null, // #203
      occurrenceEnd: row.occurrence_end ? new Date(row.occurrence_end) : null, // #203
    }));
  }

  async hasRating(userId: string, eventId: string, supabase: any): Promise<boolean> {
    const { data, error } = await supabase
      .from('load_ratings')
      .select('id')
      .eq('user_id', userId)
      .eq('event_id', eventId)
      .limit(1);

    if (error) {
      console.error('[load-history] Supabase-Fehler beim Prüfen der Bewertung:', error);
      throw new InternalServerErrorException('Die Belastungshistorie konnte nicht geladen werden.');
    }

    return (data ?? []).length > 0;
  }

  async findOccurrencesByUser(userId: string, supabase: any): Promise<HistoryOccurrence[]> {
    const { data, error } = await supabase
      .from('event_occurrences')
      .select('id, event_id, event_date, weekday, created_at, events(type)')
      .eq('user_id', userId);

    if (error) {
      console.error('[load-history] Supabase-Fehler beim Laden der Termine:', error);
      throw new InternalServerErrorException('Die Termine konnten nicht geladen werden.');
    }

    return (data ?? []).map((row: any) => ({
      occurrenceId: row.id,
      eventId: row.event_id,
      isStatic: row.events?.type === 'statisch',
      eventDate: row.event_date ?? null,
      weekday: row.weekday ?? null,
      createdAt: new Date(row.created_at),
    }));
  }
}
