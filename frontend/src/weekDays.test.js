import { describe, expect, it } from "vitest";
import { isToday, weekDaysOf } from "./weekDays";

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

// Testfälle A1–A6 aus Issue #236
describe("isToday (#236)", () => {
  const noon = new Date(2026, 11, 27, 12, 0);

  it.each([
    ["A1: heute", "2026-12-27", noon, true],
    ["A2: gestern", "2026-12-26", noon, false],
    ["A3: morgen", "2026-12-28", noon, false],
    ["A4: GW 00:00 Uhr", "2026-12-27", new Date(2026, 11, 27, 0, 0), true],
    ["A5: GW 23:59 Uhr", "2026-12-27", new Date(2026, 11, 27, 23, 59), true],
  ])("%s", (_name, date, now, expected) => {
    expect(isToday(date, now)).toBe(expected);
  });

  it("A6: in einer anderen Woche ist kein Tag heute", () => {
    expect(weekDaysOf("2027-01-05").some((day) => isToday(day.date, noon))).toBe(false);
  });
});
