-- #203 Ereignis: Belastungsgrad neu bewerten
-- Ordnet eine Bewertung der bewerteten Terminausführung zu (DIA #203, Risiko R2).
-- Ein Wochentermin ist eine Zeile in event_occurrences für alle Wochen; erst occurrence_id
-- zusammen mit occurrence_end unterscheidet die einzelnen Wochen.
--
-- occurrence_end = Ende der bewerteten Ausführung (Europe/Berlin aufgelöst, als timestamptz).
-- null           = Schätzung beim Anlegen des ersten Termins (#202).
-- Bestehende Zeilen aus #240 bleiben null und zählen damit als Schätzung.
--
-- Muss in Supabase ausgeführt sein, BEVOR das Backend mit #203 läuft,
-- sonst schlagen Insert und Select auf load_ratings fehl.

alter table public.load_ratings
  add column if not exists occurrence_end timestamptz null;

comment on column public.load_ratings.occurrence_end is
  'Ende der bewerteten Terminausführung (#203). null = Schätzung beim Anlegen.';
