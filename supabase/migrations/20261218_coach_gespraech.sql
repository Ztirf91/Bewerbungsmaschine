-- Karrierecoach: offenes Gespräch mit der KI und ihr Merkzettel
-- verlauf: die letzten Nachrichten des Gesprächs. merkzettel: was der Coach sich über Person und Arbeitswelt
-- gemerkt hat. Der Merkzettel ist das Gedächtnis über lange Gespräche hinweg und für die Person sichtbar und änderbar.
-- Ausführen im Supabase-Dashboard → SQL Editor, nach 20261115_coach.sql. Das Skript kann gefahrlos mehrfach laufen.

create table if not exists public.coach_gespraech (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  aktualisiert_am timestamptz not null default now(),
  verlauf         jsonb not null default '[]'::jsonb,
  merkzettel      text not null default ''
);

alter table public.coach_gespraech enable row level security;

drop policy if exists "coach_gespraech_lesen" on public.coach_gespraech;
create policy "coach_gespraech_lesen" on public.coach_gespraech
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "coach_gespraech_anlegen" on public.coach_gespraech;
create policy "coach_gespraech_anlegen" on public.coach_gespraech
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "coach_gespraech_aendern" on public.coach_gespraech;
create policy "coach_gespraech_aendern" on public.coach_gespraech
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop trigger if exists coach_gespraech_aktualisiert on public.coach_gespraech;
create trigger coach_gespraech_aktualisiert
  before update on public.coach_gespraech
  for each row execute function public.coach_setze_aktualisiert_am();

revoke all on table public.coach_gespraech from anon;
grant select, insert, update on table public.coach_gespraech to authenticated;
