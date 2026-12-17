-- Lebenslauf zum Verschicken. Der Profiltext (cv_text, zusatz) bleibt die Grundlage
-- und wird später je Bewerbung angepasst. Diese Spalte speichert nur die gesetzte Fassung.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.

alter table public.profile
  add column if not exists lebenslauf_json jsonb;

notify pgrst, 'reload schema';
