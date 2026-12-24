import { SupabaseLoadHistoryRepository } from './supabase-load-history.repository';

/**
 * #203 Gruppe E – Supabase-Adapter für load_ratings (Risiko R2).
 * Die Spalte occurrence_end ordnet eine Bewertung einer Terminausführung zu.
 * Testfall-Tabelle: Kommentar „Testfälle (vor dem Code)“ in Issue #203.
 */

/** Gemockter Supabase-Client: merkt sich den Insert und liefert vorgegebene Zeilen. */
function fakeClient(rows: any[] = []) {
  const inserted: any[] = [];
  const query: any = {
    select: () => query,
    eq: () => query,
    lt: () => query,
    order: async () => ({ data: rows, error: null }),
  };
  const client = {
    from: (_table: string) => ({
      insert: async (row: any) => {
        inserted.push(row);
        return { error: null };
      },
      ...query,
    }),
  };
  return { client, inserted };
}

describe('#203 E – SupabaseLoadHistoryRepository', () => {
  const repo = new SupabaseLoadHistoryRepository();

  it('E1a append schreibt occurrence_end als ISO-String', async () => {
    const { client, inserted } = fakeClient();
    await repo.append(
      {
        userId: 'u1',
        eventId: 'sport',
        occurrenceId: 'T1',
        grade: 2,
        occurrenceEnd: new Date('2026-12-14T11:00:00+01:00'),
      },
      client,
    );
    expect(inserted[0]).toMatchObject({ occurrence_id: 'T1', occurrence_end: '2026-12-14T10:00:00.000Z' });
  });

  it('E1b append ohne Terminausführung (Schätzung) schreibt occurrence_end = null', async () => {
    const { client, inserted } = fakeClient();
    await repo.append({ userId: 'u1', eventId: 'sport', occurrenceId: 'T1', grade: 3 }, client);
    expect(inserted[0]).toHaveProperty('occurrence_end', null);
  });

  it('E2 findRatingsByUser liest occurrence_id und occurrence_end', async () => {
    const { client } = fakeClient([
      {
        event_id: 'sport',
        grade: 3,
        rated_at: '2026-12-01T08:00:00+00:00',
        occurrence_id: 'T1',
        occurrence_end: null,
      },
      {
        event_id: 'sport',
        grade: 2,
        rated_at: '2026-12-14T11:00:00+00:00',
        occurrence_id: 'T1',
        occurrence_end: '2026-12-14T10:00:00+00:00',
      },
    ]);

    const result = await repo.findRatingsByUser('u1', new Date('2027-01-01T00:00:00Z'), client);

    expect(result[0]).toMatchObject({ occurrenceId: 'T1', occurrenceEnd: null });
    expect(result[1].occurrenceId).toBe('T1');
    expect(result[1].occurrenceEnd).toEqual(new Date('2026-12-14T10:00:00Z'));
  });

  it.each([
    ['E3a Bewertung vorhanden', [{ id: 'r1' }], true],
    ['E3b keine Bewertung', [], false],
  ])('%s: hasRating filtert nach Nutzer und Ereignis', async (_id, rows, expected) => {
    const filters: Record<string, string> = {};
    const query: any = {
      select: () => query,
      eq: (column: string, value: string) => {
        filters[column] = value;
        return query;
      },
      limit: async () => ({ data: rows, error: null }),
    };

    const result = await repo.hasRating('u1', 'sport', { from: () => query });

    expect(result).toBe(expected);
    expect(filters).toEqual({ user_id: 'u1', event_id: 'sport' });
  });
});
