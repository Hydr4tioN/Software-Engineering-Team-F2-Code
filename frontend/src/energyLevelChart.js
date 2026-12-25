// Logik für das Energielevel-Diagramm (#264), ohne React testbar.

// VORLÄUFIG: Farben und Grenzen werden in #263 festgelegt. Änderungen nur hier.
export const ENERGY_COLORS = [
  { max: 33, color: "#b9483f" }, // niedrig: rot
  { max: 66, color: "#d1a33a" }, // mittel: gelb
  { max: 100, color: "#5e9c76" }, // hoch: grün
];

// Farbe, die zu einem Energielevel (0 bis 100) gehört.
export function energyColor(value) {
  return ENERGY_COLORS.find((step) => value <= step.max)?.color;
}

// Die letzten 7 Tage inklusive heute als "YYYY-MM-DD", in Berliner Zeit.
export function last7Days(now = new Date()) {
  const today = now.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(`${today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() - 6 + i);
    return day.toISOString().slice(0, 10);
  });
}

// Macht aus { date, value } einen Balken: Beschriftung, Wert und Farbe.
// Ein Tag ohne Wert behält value null und bekommt keinen Balken.
export function toBars(days, colorOf) {
  return days.map(({ date, value }) => {
    const [, month, day] = date.split("-");
    return {
      label: `${day}.${month}.`,
      value,
      fill: value === null ? undefined : colorOf(value),
    };
  });
}
