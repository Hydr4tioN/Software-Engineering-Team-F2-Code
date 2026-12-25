import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { toBars } from "./energyLevelChart";

// Balkendiagramm mit einem Balken pro Tag (#264, auch für #239 nutzbar).
// days: [{ date: "YYYY-MM-DD", value: 0 bis 100 oder null }]
// colorOf: Funktion, die zu einem Wert die Farbe liefert
function DailyBarChart({ days, colorOf }) {
  return (
    <div style={{ width: "100%", height: 320 }}>
      <ResponsiveContainer>
        <BarChart data={toBars(days, colorOf)}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" interval={0} tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 100]} width={36} />
          {/* minPointSize: Wert 0 bleibt als sehr kleiner Balken sichtbar */}
          <Bar dataKey="value" minPointSize={3} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default DailyBarChart;
