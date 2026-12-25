import { EnergyLevel } from './energy-level.types';

/**
 * Port (#264): Was der Energielevel-Verlauf von der Datenbank braucht.
 * Der Supabase-Adapter folgt, sobald die Tabelle aus #263 steht.
 */
export abstract class EnergyLevelRepository {
  /** Final gespeicherte Werte des Nutzers von from bis to (beide inklusive). */
  abstract findByUser(
    userId: string,
    from: string,
    to: string,
    dbClient: unknown,
  ): Promise<EnergyLevel[]>;
}
