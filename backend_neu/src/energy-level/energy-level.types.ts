/** Final gespeichertes Energielevel eines Tages (#263). */
export interface EnergyLevel {
  date: string; // YYYY-MM-DD
  value: number; // 0 … 100
}

/** Ein Tag im Energielevel-Verlauf (#264). */
export interface DailyEnergyLevel {
  date: string; // YYYY-MM-DD
  value: number | null; // null = kein Wert gespeichert, 0 ist ein echter Wert
}
