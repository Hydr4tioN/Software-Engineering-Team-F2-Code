import { useEffect, useState } from "react";
import { toDateStr, toMinutes } from "./timelineUtils";
import { weekDaysOf } from "./weekDays";
import EventSelectionMenu from "./EventSelectionMenu";
import StressShield from "./StressShield";
import WeekView from "./WeekView";
import { getStressTolerance, getCalendarDay, deleteOccurrence } from "./eventsApi";
import "./Kalender.css";
import { useNavigate, useSearchParams } from "react-router-dom";
import { canDeleteEvent } from "./eventDeletion";

function Kalender() {
  const navigate = useNavigate();

  const [reloadKey, setReloadKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState(
    toDateStr(new Date())
  );


  const [view, setView] = useState("day");
  const [activeEvent, setActiveEvent] = useState(null);
  const [deleteError, setDeleteError] = useState(null);


  const [loaded, setLoaded] = useState({
    date: null,
    result: null,
  });

  // Stresstoleranz beim Datumswechsel laden
  useEffect(() => {
    let active = true;

    getStressTolerance(selectedDate)
      .then((result) => {
        if (active) {
          setLoaded({
            date: selectedDate,
            result,
          });
        }
      })
      .catch(() => {
        if (active) {
          setLoaded({
            date: selectedDate,
            result: null,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [selectedDate, reloadKey]);

  const stressTolerance =
    loaded.date === selectedDate
      ? loaded.result
      : null;

  // Termine der Tagesansicht aus dem Backend laden
  const [loadedDayEvents, setLoadedDayEvents] = useState({
    date: null,
    events: [],
  });

  useEffect(() => {
    let active = true;

    getCalendarDay(selectedDate)
      .then((data) => {
        if (active) {
          setLoadedDayEvents({
            date: selectedDate,
            events: data.events ?? [],
          });
        }
      })
      .catch(() => {
        if (active) {
          setLoadedDayEvents({
            date: selectedDate,
            events: [],
          });
        }
      });

    return () => {
      active = false;
    };
  }, [selectedDate, reloadKey]);

  const dayEvents =
    loadedDayEvents.date === selectedDate
      ? loadedDayEvents.events
      : [];


  // Datum ändern
  function handleDateChange(event) {
    setActiveEvent(null);
    setSelectedDate(event.target.value);
  }

  // Tages- oder Wochenansicht wechseln
  function changeView(newView) {
    setActiveEvent(null);
    setView(newView);
  }

  // Ereignis löschen (#192)
  async function handleDelete() {
    try {
      setDeleteError(null);
      await deleteOccurrence(activeEvent.id, selectedDate);
      setActiveEvent(null);
      setReloadKey((k) => k + 1); // Termine + Stresstoleranz neu laden
    } catch {
      setDeleteError("Das Ereignis konnte nicht gelöscht werden.");
    }
  }

  // 24 Stunden
  const hours = Array.from(
    { length: 24 },
    (_, index) => index
  );

  // Datum für die Anzeige
  const dateForDisplay = new Date(
    selectedDate + "T12:00:00"
  );

  const germanDate = new Intl.DateTimeFormat(
    "de-DE",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  ).format(dateForDisplay);

  // Montag bis Sonntag der gewählten Woche
  const weekDays = weekDaysOf(selectedDate);

  // Kalenderwoche berechnen
  const thursday = new Date(dateForDisplay);

  thursday.setDate(
    thursday.getDate() +
    4 -
    (thursday.getDay() || 7)
  );

  const yearStart = new Date(
    thursday.getFullYear(),
    0,
    1
  );

  const weekNumber = Math.ceil(
    ((thursday - yearStart) / 86400000 + 1) / 7
  );

  // Wochenzeitraum
  const [firstDay, lastDay] = [weekDays[0], weekDays[6]].map((day) =>
    new Date(`${day.date}T12:00:00`).toLocaleDateString("de-DE")
  );
  const weekRange = `${firstDay} – ${lastDay}`;

  // Zur Ereignisse-Seite mit vorgewähltem Datum
  function toggleEventMenu(date) {
    navigate(`/ereignisse?date=${date}`);
  }

  return (
    <div className="kalender-container">

      {/* Kalenderüberschrift */}
      <header className="kalender-header">
        <h1>
          {view === "day"
            ? "Tagesansicht"
            : "Wochenansicht"}
        </h1>

        <input
          type="date"
          lang="de-DE"
          value={selectedDate}
          onChange={handleDateChange}
        />
      </header>

      {/* Datum und Kalenderwoche */}
      <div className="kalender-date">
        {view === "day"
          ? germanDate
          : `KW ${weekNumber} · ${weekRange}`}
      </div>

      {/* Umschalten der Kalenderansicht */}
      <div className="kalender-view-switch">

        <button
          type="button"
          className={view === "day" ? "active" : ""}
          onClick={() => changeView("day")}
        >
          Tagesansicht
        </button>

        <button
          type="button"
          className={view === "week" ? "active" : ""}
          onClick={() => changeView("week")}
        >
          Wochenansicht
        </button>

      </div>

      {/* TAGESANSICHT */}
      {view === "day" ? (

        <div className="kalender-day-view">

          {/* Stresstoleranz-Anzeige */}
          <StressShield
            value={stressTolerance?.value}
            max={stressTolerance?.max ?? 100}
          />

          {/* Ereignis hinzufügen */}
          <button
            type="button"
            className="kalender-add-event-button"
            onClick={() =>
              toggleEventMenu(selectedDate)
            }
          >
            + Ereignis hinzufügen
          </button>

          {/* Tageskalender */}
          <div className="kalender-grid">

            <div className="kalender-times">
              {hours.map((hour) => (
                <div
                  className="kalender-hour"
                  key={hour}
                >
                  {String(hour).padStart(2, "0")}:00
                </div>
              ))}

              <div className="kalender-end-time">
                23:59
              </div>
            </div>

            <div className="kalender-timeline">
              {hours.map((hour) => (
                <div
                  className="kalender-hour-line"
                  key={hour}
                />
              ))}

              {dayEvents.map((ev) => {
                const startMin = toMinutes(ev.start_time);
                const endMin = toMinutes(ev.end_time);
                const heightPx = Math.max(endMin - startMin, 24);
                const timeRange = `${ev.start_time.slice(0, 5)} – ${ev.end_time.slice(0, 5)}`;

                return (
                  <div
                    key={ev.id}
                    className="kalender-event-block"
                    style={{
                      top: `${startMin}px`,
                      height: `${heightPx}px`,
                    }}
                    title={`${ev.name} (${timeRange})`}
                  >
                    <strong>{ev.name}</strong>
                    <span>{timeRange}</span>
                    {canDeleteEvent(selectedDate, ev.end_time) && (
                      <button
                        type="button"
                        className="kalender-event-settings"
                        aria-label={`Aktionen für ${ev.name}`}
                        onClick={() => setActiveEvent(ev)}
                      >
                        ⚙
                      </button>
                    )}
                  </div>
                );
              })}
              {activeEvent && (
                <div
                  className="kalender-actions-menu"
                  style={{
                    top: `${toMinutes(activeEvent.start_time) + 28}px`,
                  }}
                >
                  <div className="kalender-actions-header">
                    <strong>Ereignis-Aktionen</strong>

                    <button
                      type="button"
                      aria-label="Menü schließen"
                      onClick={() => setActiveEvent(null)}
                    >
                      ×
                    </button>
                  </div>

                  <button
                    type="button"
                    className="kalender-delete-action"
                    onClick={handleDelete}
                  >
                    🗑 Ereignis löschen
                    <small>(nur für diesen Tag)</small>
                  </button>
                  {deleteError && <p className="kalender-delete-error">{deleteError}</p>}
                </div>
              )}
            </div>

          </div>

        </div>

      ) : (
        /* WOCHENANSICHT (#256) */
        <WeekView days={weekDays} onAdd={toggleEventMenu} />
      )}

    </div>
  );
}

export default Kalender;