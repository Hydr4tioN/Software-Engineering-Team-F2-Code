import { describe, expect, it } from "vitest";
import { ENERGY_COLORS, energyColor, last7Days, toBars } from "./energyLevelChart";

// Testfälle B, C und D aus Issue #264 (vor der Umsetzung festgelegt)
describe("last7Days (#264)", () => {
  it.each([
    ["B1: normaler Tag", "2026-12-14T12:00:00+01:00", "2026-12-08", "2026-12-14"],
    ["B2: 23:30 UTC ist in Berlin schon der nächste Tag", "2026-12-14T23:30:00Z", "2026-12-09", "2026-12-15"],
    ["B3: Jahreswechsel", "2027-01-03T12:00:00+01:00", "2026-12-28", "2027-01-03"],
  ])("%s", (_name, now, first, last) => {
    const days = last7Days(new Date(now));
    expect(days).toHaveLength(7);
    expect(days[0]).toBe(first);
    expect(days[6]).toBe(last);
  });
});

describe("energyColor (#264)", () => {
  const [low, middle, high] = ENERGY_COLORS.map((step) => step.color);

  it.each([
    ["C1: Minimum", 0, low],
    ["C2: Maximum", 100, high],
    ["C3: letzter Wert niedrig", 33, low],
    ["C3: erster Wert mittel", 34, middle],
    ["C3: letzter Wert mittel", 66, middle],
    ["C3: erster Wert hoch", 67, high],
  ])("%s", (_name, value, color) => {
    expect(energyColor(value)).toBe(color);
  });
});

describe("toBars (#264)", () => {
  it("D1: Tag mit Wert", () => {
    expect(toBars([{ date: "2026-12-14", value: 70 }], energyColor)).toEqual([
      { label: "14.12.", value: 70, fill: energyColor(70) },
    ]);
  });

  it("D2: Tag ohne Wert bleibt null", () => {
    expect(toBars([{ date: "2026-12-13", value: null }], energyColor)[0]).toMatchObject({
      label: "13.12.",
      value: null,
    });
  });

  it("D3: Wert 0 bleibt 0", () => {
    expect(toBars([{ date: "2026-12-12", value: 0 }], energyColor)[0].value).toBe(0);
  });
});
