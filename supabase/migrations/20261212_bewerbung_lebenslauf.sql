-- Lebenslauf, der zu einer einzelnen Ausschreibung passt.
-- Der Text im Profil (cv_text) bleibt die Quelle und wird hier nicht überschrieben.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.

alter table public.bewerbungen
  add column if not exists lebenslauf_json jsonb;

notify pgrst, 'reload schema';
