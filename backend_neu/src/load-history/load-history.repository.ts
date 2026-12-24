import { HistoryOccurrence, LoadRating, NewLoadRating } from './load-history.types';

/**
 * Port (#240): Was Historie und Termin-Anlage von der Datenbank brauchen.
 * Die einzige Implementierung mit Tabellennamen ist der Supabase-Adapter.
 * In load_ratings wird nur eingefügt, nie geändert oder gelöscht (append-only).
 */
export abstract class LoadHistoryRepository {
  abstract append(rating: NewLoadRating, dbClient: any): Promise<void>;

  /** Alle Bewertungen des Nutzers mit ratedAt < until. */
  abstract findRatingsByUser(userId: string, until: Date, dbClient: any): Promise<LoadRating[]>;

  abstract findOccurrencesByUser(userId: string, dbClient: any): Promise<HistoryOccurrence[]>;

  /** Hat der Nutzer dieses Ereignis schon einmal bewertet (Schätzung oder Neubewertung, #203)? */
  abstract hasRating(userId: string, eventId: string, dbClient: any): Promise<boolean>;
}
