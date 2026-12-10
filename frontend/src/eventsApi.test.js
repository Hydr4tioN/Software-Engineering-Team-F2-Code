import { afterEach, describe, expect, it, vi } from "vitest";
import { getStressTolerance, deleteOccurrence } from "./eventsApi";

// Supabase wird ersetzt: eingeloggt mit festem Test-Token
vi.mock("./supabaseClient", () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: { access_token: "test-token" } } }),
    },
  },
}));

const respond = (status, body) =>
  vi.fn().mockResolvedValue({ ok: status < 400, status, json: () => Promise.resolve(body) });

afterEach(() => vi.unstubAllGlobals());

// Testfälle B1–B2 aus Issue #200 (vor der Umsetzung festgelegt)
describe("getStressTolerance (#200)", () => {
  it("B1: ruft den Endpoint mit Datum und Token auf und liefert die Antwort", async () => {
    const fetchMock = respond(200, { date: "2026-11-18", value: 100, max: 100, min: 0 });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getStressTolerance("2026-11-18");

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:3000/api/stress-tolerance?date=2026-11-18");
    expect(options.headers.Authorization).toBe("Bearer test-token");
    expect(result).toMatchObject({ value: 100, max: 100 });
  });

  it("B2: Backend-Fehler → wirft, damit keine falsche Zahl angezeigt wird", async () => {
    vi.stubGlobal("fetch", respond(500, { message: "Internal Server Error" }));

    await expect(getStressTolerance("2026-11-18")).rejects.toThrow();
  });
});

// Ereignis löschen (#192)
describe("deleteOccurrence (#192)", () => {
  it("ruft DELETE mit Termin-ID, Datum und Token auf", async () => {
    // 204 = Erfolg ohne Inhalt, json() schlägt deshalb fehl
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: () => Promise.reject(new Error("kein Inhalt")),
    });
    vi.stubGlobal("fetch", fetchMock);

    await deleteOccurrence("occ-1", "2026-12-10");

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:3000/api/events/occurrences/occ-1?date=2026-12-10");
    expect(options.method).toBe("DELETE");
    expect(options.headers.Authorization).toBe("Bearer test-token");
  });

  it("Backend-Fehler → wirft, damit das Ereignis nicht aus der Liste verschwindet", async () => {
    vi.stubGlobal("fetch", respond(403, { message: "Abgeschlossene Ereignisse können nicht gelöscht werden." }));

    await expect(deleteOccurrence("occ-1", "2026-12-10")).rejects.toThrow(
      "Abgeschlossene Ereignisse können nicht gelöscht werden.",
    );
  });
});
