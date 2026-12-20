-- Freigabe per Mail statt über eine Seite in der App.
-- gemeldet_am: wann der Betreiber zuletzt eine Mail zu dieser Anfrage bekommen hat. Verhindert, dass jeder Klick
-- auf „Erneut prüfen“ eine neue Mail auslöst.
-- Ausführen im Supabase-Dashboard → SQL Editor, nach 20261218_zugang.sql. Das Skript kann gefahrlos mehrfach laufen.

alter table public.zugang
  add column if not exists gemeldet_am timestamptz;
