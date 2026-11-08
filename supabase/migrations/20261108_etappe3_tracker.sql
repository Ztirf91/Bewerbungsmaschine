-- Etappe 3: Tracker-Grundlagen
-- Ergänzt, was laut CLAUDE.md Abschnitt 4 vorausgesetzt wird, in der Datenbank aber fehlt.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.

-- 1) Fehlende Spalten in bewerbungen ---------------------------------------
alter table public.bewerbungen
  add column if not exists aktualisiert_am      timestamptz not null default now(),
  add column if not exists beworben_am          date,
  add column if not exists naechster_schritt    text,
  add column if not exists naechster_schritt_am date,
  add column if not exists kanal                text;

alter table public.bewerbungen drop constraint if exists bewerbungen_kanal_check;
alter table public.bewerbungen
  add constraint bewerbungen_kanal_check
  check (kanal is null or kanal in ('Portal', 'E-Mail', 'Initiativ', 'Empfehlung'));

-- 2) Trigger vor dem Speichern: aktualisiert_am und beworben_am ------------
create or replace function public.bewerbungen_vor_aenderung()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.aktualisiert_am := now();

  -- beworben_am setzen, wenn der Status auf „Beworben" wechselt
  -- (ein bereits eingetragenes Datum bleibt erhalten)
  if new.status = 'Beworben'
     and (tg_op = 'INSERT' or old.status is distinct from new.status)
     and new.beworben_am is null then
    new.beworben_am := (now() at time zone 'Europe/Berlin')::date;
  end if;

  return new;
end;
$$;

drop trigger if exists bewerbungen_vor_aenderung on public.bewerbungen;
create trigger bewerbungen_vor_aenderung
  before insert or update on public.bewerbungen
  for each row execute function public.bewerbungen_vor_aenderung();

-- 3) Tabelle bewerbungen_verlauf -------------------------------------------
create table if not exists public.bewerbungen_verlauf (
  id            bigint generated always as identity primary key,
  bewerbung_id  uuid not null references public.bewerbungen(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  geaendert_am  timestamptz not null default now(),
  status_alt    text,
  status_neu    text not null
);

create index if not exists bewerbungen_verlauf_bewerbung_idx
  on public.bewerbungen_verlauf (bewerbung_id, geaendert_am);

alter table public.bewerbungen_verlauf enable row level security;

-- Nutzer dürfen nur ihren eigenen Verlauf lesen. Schreiben kann nur der Trigger.
drop policy if exists "eigenen verlauf lesen" on public.bewerbungen_verlauf;
create policy "eigenen verlauf lesen" on public.bewerbungen_verlauf
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- 4) Trigger nach dem Speichern: Statuswechsel protokollieren --------------
-- security definer: Die Funktion läuft mit den Rechten ihres Besitzers und darf
-- deshalb in den Verlauf schreiben, obwohl Nutzer dort keine INSERT-Rechte haben.
create or replace function public.bewerbungen_status_protokollieren()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.bewerbungen_verlauf (bewerbung_id, user_id, status_alt, status_neu)
    values (new.id, new.user_id, null, new.status);
  elsif old.status is distinct from new.status then
    insert into public.bewerbungen_verlauf (bewerbung_id, user_id, status_alt, status_neu)
    values (new.id, new.user_id, old.status, new.status);
  end if;
  return null;
end;
$$;

revoke execute on function public.bewerbungen_status_protokollieren() from public, anon, authenticated;

drop trigger if exists bewerbungen_status_protokollieren on public.bewerbungen;
create trigger bewerbungen_status_protokollieren
  after insert or update of status on public.bewerbungen
  for each row
  when (new.user_id is not null)
  execute function public.bewerbungen_status_protokollieren();
