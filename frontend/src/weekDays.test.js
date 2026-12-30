import { describe, expect, it } from "vitest";
import { weekDaysOf } from "./weekDays";

// Testfälle A1–A5 aus Issue #256 (vor der Umsetzung festgelegt)
describe("weekDaysOf (#256)", () => {
  it.each([
    ["A1: Tag in der Woche", "2026-12-23", "2026-12-21", "2026-12-27"],
    ["A2: GW Montag", "2026-12-21", "2026-12-21", "2026-12-27"],
    ["A3: GW Sonntag", "2026-12-27", "2026-12-21", "2026-12-27"],
    ["A4: GW nächster Montag", "2026-12-28", "2026-12-28", "2027-01-03"],
    ["A5: GW Jahreswechsel", "2027-01-01", "2026-12-28", "2027-01-03"],
  ])("%s", (_name, date, monday, sunday) => {
    const days = weekDaysOf(date);
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ name: "Montag", date: monday });
    expect(days[6]).toEqual({ name: "Sonntag", date: sunday });
  });
});
