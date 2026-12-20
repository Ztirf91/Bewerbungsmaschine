-- Pfade, Stellensuche, Gesprächsübung
-- 1) coach_ideen: bis zu drei Ziele als Pfad festlegen (Hypothese, Test, Abbruchkriterium, Prüfdatum)
-- 2) bewerbungen: Zuordnung zum Pfad, Probegespräch und Nachbereitung
-- 3) stellensuche: Orte und Umkreis je Person
-- 4) geschichten: Beispielgeschichten für Gespräche
-- Ausführen im Supabase-Dashboard → SQL Editor, nach den älteren Skripten. Das Skript kann gefahrlos mehrfach laufen.

-- 1) Pfade -------------------------------------------------------------------
-- Ein Pfad ist eine Richtung aus dem Zielpool (status = 'erforschen'), auf die sich die Person festgelegt hat.
alter table public.coach_ideen
  add column if not exists pfad_seit    timestamptz,
  add column if not exists pfad_haupt   boolean not null default false,
  add column if not exists hypothese    text not null default '',
  add column if not exists test         text not null default '',
  add column if not exists abbruch      text not null default '',
  add column if not exists pruefen_am   date,
  add column if not exists pruefungen   jsonb not null default '[]'::jsonb,
  add column if not exists suchbegriffe jsonb not null default '[]'::jsonb;

-- Höchstens ein Hauptpfad je Person.
create unique index if not exists coach_ideen_ein_hauptpfad
  on public.coach_ideen (user_id) where pfad_haupt;

-- Regeln in der Datenbank, damit sie auch gelten, wenn die App sie vergisst:
-- Nur Ziele aus dem Zielpool können Pfad sein, und es gibt höchstens drei.
create or replace function public.coach_ideen_pfad_regeln()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> 'erforschen' then
    new.pfad_seit := null;
  end if;
  if new.pfad_seit is null then
    new.pfad_haupt := false;
  end if;

  if new.pfad_seit is not null and (tg_op = 'INSERT' or old.pfad_seit is null) then
    if (select count(*) from public.coach_ideen
         where user_id = new.user_id and pfad_seit is not null and id <> new.id) >= 3 then
      raise exception 'pfad_limit' using hint = 'Es sind schon drei Pfade festgelegt.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists coach_ideen_pfad_regeln on public.coach_ideen;
create trigger coach_ideen_pfad_regeln
  before insert or update on public.coach_ideen
  for each row execute function public.coach_ideen_pfad_regeln();

-- 2) Bewerbungen -------------------------------------------------------------
-- pfad_id: zu welchem Pfad die Bewerbung gehört. Wird der Pfad gelöscht, bleibt die Bewerbung ohne Pfad stehen.
-- uebung: Fragen und Antworten aus dem Probegespräch. nachbereitung: wie das echte Gespräch lief.
-- Rechte und Policies von bewerbungen gelten für die neuen Spalten mit.
alter table public.bewerbungen
  add column if not exists pfad_id       uuid references public.coach_ideen (id) on delete set null,
  add column if not exists uebung        jsonb,
  add column if not exists nachbereitung jsonb;

create index if not exists bewerbungen_pfad_idx on public.bewerbungen (pfad_id);

-- 3) Stellensuche: Orte und Umkreis, eine Zeile pro Person ---------------------
create table if not exists public.stellensuche (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  aktualisiert_am timestamptz not null default now(),
  orte            jsonb not null default '[]'::jsonb,
  umkreis         integer not null default 25 check (umkreis between 0 and 200)
);

alter table public.stellensuche enable row level security;

drop policy if exists "stellensuche_lesen" on public.stellensuche;
create policy "stellensuche_lesen" on public.stellensuche
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "stellensuche_anlegen" on public.stellensuche;
create policy "stellensuche_anlegen" on public.stellensuche
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "stellensuche_aendern" on public.stellensuche;
create policy "stellensuche_aendern" on public.stellensuche
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop trigger if exists stellensuche_aktualisiert on public.stellensuche;
create trigger stellensuche_aktualisiert
  before update on public.stellensuche
  for each row execute function public.coach_setze_aktualisiert_am();

revoke all on table public.stellensuche from anon;
grant select, insert, update on table public.stellensuche to authenticated;

-- 4) Beispielgeschichten ------------------------------------------------------
-- Eine Geschichte gehört der Person, nicht einer Bewerbung. Sie wird über Bewerbungen hinweg wiederverwendet.
create table if not exists public.geschichten (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  erstellt_am     timestamptz not null default now(),
  aktualisiert_am timestamptz not null default now(),
  titel           text not null,
  situation       text not null default '',
  aufgabe         text not null default '',
  handlung        text not null default '',
  ergebnis        text not null default '',
  themen          jsonb not null default '[]'::jsonb
);

create index if not exists geschichten_user_idx
  on public.geschichten (user_id, aktualisiert_am desc);

alter table public.geschichten enable row level security;

drop policy if exists "geschichten_lesen" on public.geschichten;
create policy "geschichten_lesen" on public.geschichten
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "geschichten_anlegen" on public.geschichten;
create policy "geschichten_anlegen" on public.geschichten
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "geschichten_aendern" on public.geschichten;
create policy "geschichten_aendern" on public.geschichten
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "geschichten_loeschen" on public.geschichten;
create policy "geschichten_loeschen" on public.geschichten
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists geschichten_aktualisiert on public.geschichten;
create trigger geschichten_aktualisiert
  before update on public.geschichten
  for each row execute function public.coach_setze_aktualisiert_am();

revoke all on table public.geschichten from anon;
grant select, insert, update, delete on table public.geschichten to authenticated;
