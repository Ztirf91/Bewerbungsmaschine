-- Zukunftsprüfung je Ziel: Wie verändert KI diese Arbeit, was bleibt, wo liegt der eigene Vorteil.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.
alter table public.coach_ideen add column if not exists zukunft jsonb;
