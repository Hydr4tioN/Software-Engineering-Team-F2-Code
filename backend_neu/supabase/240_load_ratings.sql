-- #240 Belastungshistorie
-- Im Supabase-Dashboard unter "SQL Editor" komplett ausführen. Mehrfaches Ausführen ist unschädlich.
--
-- Idee: Jede Bewertung ist eine eigene Zeile. Es wird nur eingefügt, nie geändert oder gelöscht.
-- Gültige Belastungswerte und Tageswerte rechnet das Backend daraus aus.

-- 1) Tabelle load_ratings
--    Die Typen von event_id und occurrence_id werden von events.id und event_occurrences.id
--    übernommen (uuid oder bigint), damit die Fremdschlüssel in jedem Fall passen.
do $$
declare
  event_id_type text;
  occurrence_id_type text;
begin
  select format_type(atttypid, atttypmod) into event_id_type
    from pg_attribute where attrelid = 'public.events'::regclass and attname = 'id';
  select format_type(atttypid, atttypmod) into occurrence_id_type
    from pg_attribute where attrelid = 'public.event_occurrences'::regclass and attname = 'id';

  execute format($sql$
    create table if not exists public.load_ratings (
      id            uuid primary key default gen_random_uuid(),
      user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
      event_id      %s not null references public.events (id),
      occurrence_id %s references public.event_occurrences (id) on delete set null,
      grade         smallint not null check (grade between 1 and 5),
      rated_at      timestamptz not null default now()
    )$sql$, event_id_type, occurrence_id_type);
end $$;

create index if not exists load_ratings_user_rated_at_idx
  on public.load_ratings (user_id, rated_at);

-- 2) Rechte (RLS): nur eigene Zeilen lesen und einfügen.
--    Bewusst KEINE update- und delete-Policy: Bewertungen sind unveränderlich (Risiko R1).
alter table public.load_ratings enable row level security;

drop policy if exists "load_ratings_select_own" on public.load_ratings;
create policy "load_ratings_select_own" on public.load_ratings
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "load_ratings_insert_own" on public.load_ratings;
create policy "load_ratings_insert_own" on public.load_ratings
  for insert to authenticated with check (auth.uid() = user_id);

-- 3) Anlagezeitpunkt für Termine: Ein wöchentlicher Termin zählt erst ab seiner Anlage (Risiko R2).
--    Bestehende Termine bekommen den Zeitpunkt der Migration.
alter table public.event_occurrences
  add column if not exists created_at timestamptz not null default now();

-- Kontrolle
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'load_ratings'
order by ordinal_position;
