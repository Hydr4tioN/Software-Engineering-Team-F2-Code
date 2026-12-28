import { DAY_NAMES, toDateStr } from "./timelineUtils";

// Die 7 Tage (Montag bis Sonntag) der Woche, in der das Datum liegt (#256).
// Eingabe: "YYYY-MM-DD", Ausgabe: [{ name: "Montag", date: "YYYY-MM-DD" }, ...]
export function weekDaysOf(dateStr) {
  // 12 Uhr mittags, damit die Zeitumstellung den Tag nicht verschiebt
  const selected = new Date(`${dateStr}T12:00:00`);
  const daysSinceMonday = (selected.getDay() || 7) - 1;

  return DAY_NAMES.map((name, index) => {
    const day = new Date(selected);
    day.setDate(selected.getDate() - daysSinceMonday + index);
    return { name, date: toDateStr(day) };
  });
}

// Ist das Datum der heutige Tag? (#236)
export function isToday(dateStr, now = new Date()) {
  return dateStr === toDateStr(now);
}
