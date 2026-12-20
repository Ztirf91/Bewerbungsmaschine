-- Ziele mit Strategie und eigenem Profiltext
-- etappen: die Strategie zum Ziel als Folge von Etappen zwischen Punkt A und dem Stern.
-- profiltext: der Absatz oben auf dem Lebenslauf, zugeschnitten auf dieses Ziel.
-- Außerdem: Drei Pfade sind nur noch ein Richtwert. Die Datenbank lässt bis zu sechs zu.
-- Ausführen im Supabase-Dashboard → SQL Editor, nach 20261218_pfade_stellen_gespraech.sql. Kann gefahrlos mehrfach laufen.

alter table public.coach_ideen
  add column if not exists etappen    jsonb not null default '[]'::jsonb,
  add column if not exists profiltext text not null default '';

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
         where user_id = new.user_id and pfad_seit is not null and id <> new.id) >= 6 then
      raise exception 'pfad_limit' using hint = 'Es sind schon sechs Pfade festgelegt.';
    end if;
  end if;

  return new;
end;
$$;
