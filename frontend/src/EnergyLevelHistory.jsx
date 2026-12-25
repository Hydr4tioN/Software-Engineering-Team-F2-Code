import DailyBarChart from "./DailyBarChart";
import { energyColor, last7Days } from "./energyLevelChart";

// TODO #264: Testdaten durch GET /api/analytics/energy-levels ersetzen (vor dem Merge!)
const TEST_VALUES = [30, 55, null, 80, 0, 67, 100];

// Verlauf des Energielevels der letzten 7 Tage (#264).
function EnergyLevelHistory() {
  const days = last7Days().map((date, i) => ({ date, value: TEST_VALUES[i] }));
  const hasValues = days.some((day) => day.value !== null);

  return (
    <section>
      <h2>Energielevel der letzten 7 Tage</h2>
      {hasValues ? <DailyBarChart days={days} colorOf={energyColor} /> : <p>Noch keine Werte</p>}
    </section>
  );
}

export default EnergyLevelHistory;
