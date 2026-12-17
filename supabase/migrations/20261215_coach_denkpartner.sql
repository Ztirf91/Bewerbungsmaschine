-- Karrierecoach mit KI als Denkpartner
-- 1) coach_bild: das Bild von dir, das die KI vorschlägt und du bestätigst oder korrigierst. Eine Zeile pro Person.
-- 2) coach_ideen.welt_karte: pro Ziel eine Einschätzung, wie diese Arbeit in der Welt aussieht.
-- Ausführen im Supabase-Dashboard → SQL Editor, nach 20261115_coach.sql. Das Skript kann gefahrlos mehrfach laufen.

-- 1) Bild von dir -----------------------------------------------------------
create table if not exists public.coach_bild (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  aktualisiert_am timestamptz not null default now(),
  punkte          jsonb not null default '[]'::jsonb,
  gespraech       jsonb not null default '[]'::jsonb,
  frage           jsonb
);

alter table public.coach_bild enable row level security;

drop policy if exists "coach_bild_lesen" on public.coach_bild;
create policy "coach_bild_lesen" on public.coach_bild
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "coach_bild_anlegen" on public.coach_bild;
create policy "coach_bild_anlegen" on public.coach_bild
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "coach_bild_aendern" on public.coach_bild;
create policy "coach_bild_aendern" on public.coach_bild
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop trigger if exists coach_bild_aktualisiert on public.coach_bild;
create trigger coach_bild_aktualisiert
  before update on public.coach_bild
  for each row execute function public.coach_setze_aktualisiert_am();

revoke all on table public.coach_bild from anon;
grant select, insert, update on table public.coach_bild to authenticated;

-- 2) Weltkarte pro Ziel ------------------------------------------------------
-- Rechte und Policies von coach_ideen gelten für die neue Spalte mit.
alter table public.coach_ideen add column if not exists welt_karte jsonb;
