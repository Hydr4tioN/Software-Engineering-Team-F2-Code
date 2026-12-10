import { describe, expect, it } from "vitest";
import { canDeleteEvent } from "./eventDeletion";

// Testfälle aus Issue #192 (vor der Umsetzung festgelegt)
describe("canDeleteEvent (#192)", () => {

  it("A1: Zukünftiges Ereignis darf gelöscht werden", () => {
    const now = new Date("2026-12-10T09:00:00");

    expect(
      canDeleteEvent("2026-12-10", "12:00", now)
    ).toBe(true);
  });

  it("A2: Abgeschlossenes Ereignis darf nicht gelöscht werden", () => {
    const now = new Date("2026-12-10T13:00:00");

    expect(
      canDeleteEvent("2026-12-10", "12:00", now)
    ).toBe(false);
  });

});