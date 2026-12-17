-- Karriere-Coach: Du, Welt, Strategie
-- Neue Tabellen. profile und bewerbungen bleiben unverändert.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.
-- Der Coach nutzt denselben Login wie die Bewerbungsmaschine. Keine extra Redirect-URL.

-- 1) Du: ein Stand pro Speichern -------------------------------------------
create table if not exists public.coach_du (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  erstellt_am  timestamptz not null default now(),
  rahmen       text not null default 'strecke',
  eingabe      jsonb not null
);

create index if not exists coach_du_user_idx
  on public.coach_du (user_id, erstellt_am desc);

alter table public.coach_du enable row level security;

drop policy if exists "coach_du_lesen" on public.coach_du;
create policy "coach_du_lesen" on public.coach_du
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "coach_du_anlegen" on public.coach_du;
create policy "coach_du_anlegen" on public.coach_du
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- 2) Welt: eigene Notizen und die letzte Einschätzung ----------------------
create table if not exists public.coach_welt (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  aktualisiert_am timestamptz not null default now(),
  notizen         text not null default '',
  text            text not null default '',
  offen           text not null default ''
);

alter table public.coach_welt enable row level security;

drop policy if exists "coach_welt_lesen" on public.coach_welt;
create policy "coach_welt_lesen" on public.coach_welt
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "coach_welt_anlegen" on public.coach_welt;
create policy "coach_welt_anlegen" on public.coach_welt
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "coach_welt_aendern" on public.coach_welt;
create policy "coach_welt_aendern" on public.coach_welt
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3) Ideen: Vorschlag, Merkliste oder zurückgestellt -----------------------
create table if not exists public.coach_ideen (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  erstellt_am     timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now(),
  rahmen          text not null default 'strecke',
  status          text not null default 'vorschlag'
                  check (status in ('vorschlag', 'erforschen', 'zurueckgestellt')),
  titel           text not null,
  a_satz          text not null default '',
  stern_satz      text not null default '',
  strecke         text not null check (strecke in ('kurz', 'laenger', 'sehr_lang')),
  weil            text not null default '',
  naechster_blick text not null default '',
  welt_satz       text not null default ''
);

create index if not exists coach_ideen_user_idx
  on public.coach_ideen (user_id, status);

alter table public.coach_ideen enable row level security;

drop policy if exists "coach_ideen_lesen" on public.coach_ideen;
create policy "coach_ideen_lesen" on public.coach_ideen
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "coach_ideen_anlegen" on public.coach_ideen;
create policy "coach_ideen_anlegen" on public.coach_ideen
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "coach_ideen_aendern" on public.coach_ideen;
create policy "coach_ideen_aendern" on public.coach_ideen
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "coach_ideen_loeschen" on public.coach_ideen;
create policy "coach_ideen_loeschen" on public.coach_ideen
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 4) aktualisiert_am -------------------------------------------------------
create or replace function public.coach_setze_aktualisiert_am()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.aktualisiert_am := now();
  return new;
end;
$$;

drop trigger if exists coach_welt_aktualisiert on public.coach_welt;
create trigger coach_welt_aktualisiert
  before update on public.coach_welt
  for each row execute function public.coach_setze_aktualisiert_am();

drop trigger if exists coach_ideen_aktualisiert on public.coach_ideen;
create trigger coach_ideen_aktualisiert
  before update on public.coach_ideen
  for each row execute function public.coach_setze_aktualisiert_am();

-- 5) Rechte: nur eingeloggte Personen, und auch dann nur die eigenen Zeilen (RLS)
revoke all on table public.coach_du from anon;
revoke all on table public.coach_welt from anon;
revoke all on table public.coach_ideen from anon;

grant select, insert on table public.coach_du to authenticated;
grant select, insert, update on table public.coach_welt to authenticated;
grant select, insert, update, delete on table public.coach_ideen to authenticated;
