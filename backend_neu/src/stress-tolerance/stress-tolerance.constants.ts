/**
 * Zentrale Werte für die Stresstoleranz (#198).
 * Änderungen am Wertebereich nur hier vornehmen.
 */
export const STRESS_TOLERANCE = {
  START: 100, // Startwert jedes Tages = Maximum der Anzeige ("x / 100")
  MIN: 0, // darf nicht unterschritten werden
} as const;


/** Vorgaben für den zeitlichen Verlauf (Balkendiagramm). */
export const STRESS_TOLERANCE_HISTORY = {
  DEFAULT_DAYS: 14,
  MIN_DAYS: 1,
  MAX_DAYS: 90,
  TIME_ZONE: "Europe/Berlin",
} as const;