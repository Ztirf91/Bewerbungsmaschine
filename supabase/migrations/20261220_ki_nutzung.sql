-- Nutzung der KI je Aufruf: Tokens und geschätzte Kosten.
-- Jede Person sieht nur die eigenen Zeilen. Admins sehen alle.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.

create table if not exists public.ki_nutzung (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  email        text,
  erstellt_am  timestamptz not null default now(),
  pfad         text not null,
  modell       text not null,
  tokens_ein   integer not null default 0,
  tokens_aus   integer not null default 0,
  kosten_usd   numeric(12, 6) not null default 0
);

alter table public.ki_nutzung add column if not exists email text;

create index if not exists ki_nutzung_user_idx on public.ki_nutzung (user_id, erstellt_am desc);
create index if not exists ki_nutzung_zeit_idx on public.ki_nutzung (erstellt_am desc);

alter table public.ki_nutzung enable row level security;

drop policy if exists "ki_nutzung selbst oder admin lesen" on public.ki_nutzung;
create policy "ki_nutzung selbst oder admin lesen" on public.ki_nutzung
  for select to authenticated
  using ((select auth.uid()) = user_id or public.ist_app_admin());

revoke all on table public.ki_nutzung from anon;
grant select on table public.ki_nutzung to authenticated;
-- Schreiben nur über die Service-Role in den Edge Functions, nicht aus dem Browser.
