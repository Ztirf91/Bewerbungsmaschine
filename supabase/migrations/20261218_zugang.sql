-- Zugangskontrolle: Jede Person hat eigene Daten (RLS auf den anderen Tabellen).
-- Neu: Nur freigegebene Konten dürfen die App und die KI nutzen (Tokens kosten Geld).
-- Ablauf: Anmeldung → Status „angefragt“ → Mail an die Adressen in app_admins → Freigabe über den Link darin (/freigabe).
-- Abschnitte: 1) app_admins anlegen und die eigene Adresse eintragen, 2) Tabelle zugang mit Policies,
-- 3) optional die eigene Zeile freigeben. Danach 20261218_zugang_mail.sql ausführen.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.

-- 1) Wer darf freigeben? Trage unten DEINE E-Mail ein (die, mit der du dich anmeldest).
create table if not exists public.app_admins (
  email text primary key
);

alter table public.app_admins enable row level security;

-- Admins sehen die Liste; niemand sonst.
drop policy if exists "admins lesen" on public.app_admins;
create policy "admins lesen" on public.app_admins
  for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

revoke all on table public.app_admins from anon;
grant select on table public.app_admins to authenticated;

-- >>> HIER deine Admin-E-Mail eintragen (oder später per SQL: insert into app_admins …)
-- insert into public.app_admins (email) values ('deine@mail.de')
--   on conflict (email) do nothing;

-- 2) Zugang je Person -------------------------------------------------------
create table if not exists public.zugang (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  email           text not null,
  status          text not null default 'angefragt'
                  check (status in ('angefragt', 'freigegeben', 'gesperrt')),
  angefragt_am    timestamptz not null default now(),
  entschieden_am  timestamptz,
  notiz           text
);

create index if not exists zugang_status_idx on public.zugang (status);
create index if not exists zugang_email_idx on public.zugang (lower(email));

alter table public.zugang enable row level security;

create or replace function public.ist_app_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.app_admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.ist_app_admin() from public;
grant execute on function public.ist_app_admin() to authenticated;

-- Eigene Zeile lesen
drop policy if exists "zugang selbst lesen" on public.zugang;
create policy "zugang selbst lesen" on public.zugang
  for select to authenticated
  using ((select auth.uid()) = user_id or public.ist_app_admin());

-- Beim ersten Login anlegen (nur die eigene Zeile, nur angefragt)
drop policy if exists "zugang selbst anlegen" on public.zugang;
create policy "zugang selbst anlegen" on public.zugang
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'angefragt'
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- Admins dürfen Status ändern; die Person selbst nicht
drop policy if exists "zugang admin aendern" on public.zugang;
create policy "zugang admin aendern" on public.zugang
  for update to authenticated
  using (public.ist_app_admin())
  with check (public.ist_app_admin());

revoke all on table public.zugang from anon;
grant select, insert on table public.zugang to authenticated;
grant update on table public.zugang to authenticated;

-- 3) Optional: dich selbst sofort freigeben, sobald Admin-E-Mail und Login existieren.
-- Nach dem ersten eigenen Login im SQL Editor:
--   insert into public.zugang (user_id, email, status, entschieden_am)
--   select id, email, 'freigegeben', now() from auth.users
--   where lower(email) = lower('deine@mail.de')
--   on conflict (user_id) do update
--     set status = 'freigegeben', entschieden_am = now();
