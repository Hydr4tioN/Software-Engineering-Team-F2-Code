import { useEffect, useState } from "react";
import StressShield from "./StressShield";
import { getStressTolerance } from "./eventsApi";
import { isToday } from "./weekDays";

// Wochenansicht (#256): ein Tag pro Zeile mit Wochentag, Datum und Stresstoleranz.
// days: [{ name: "Montag", date: "YYYY-MM-DD" }, ...], onAdd(date): Klick auf den Plus-Button
function WeekView({ days, onAdd }) {
  const monday = days[0].date;
  const [loaded, setLoaded] = useState({ monday: null, results: {} });

  // Gleicher Endpunkt wie in der Tagesansicht, damit beide denselben Wert zeigen
  useEffect(() => {
    let active = true;

    Promise.all(
      // Schlägt ein Tag fehl, bleibt nur dieser Tag ohne Wert
      days.map((day) => getStressTolerance(day.date).catch(() => null))
    ).then((list) => {
      if (active) {
        const results = Object.fromEntries(days.map((day, i) => [day.date, list[i]]));
        setLoaded({ monday, results });
      }
    });

    return () => {
      active = false;
    };
    // Nur neu laden, wenn sich die Woche ändert (days ist bei jedem Rendern ein neues Array)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monday]);

  return (
    <ul className="kalender-week-list">
      {days.map(({ name, date }) => {
        const [, month, dayOfMonth] = date.split("-");
        const today = isToday(date);
        const result = loaded.monday === monday ? loaded.results[date] : null;

        return (
          <li
            key={date}
            className={`kalender-week-row ${today ? "kalender-week-row--today" : ""}`}
            aria-current={today ? "date" : undefined}
          >
            <div className="kalender-week-day">
              <strong>{name}</strong>
              <span>{`${dayOfMonth}.${month}.`}</span>
            </div>

            <StressShield value={result?.value} max={result?.max ?? 100} />

            <button
              type="button"
              className="kalender-week-add"
              onClick={() => onAdd(date)}
              aria-label={`Ereignis am ${name} hinzufügen`}
            >
              +
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default WeekView;
