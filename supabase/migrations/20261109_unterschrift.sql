-- Unterschrift als Bild im Anschreiben
-- Legt einen PRIVATEN Speicherbereich (Storage-Bucket) „unterschriften“ an.
-- Jede Person hat darin einen eigenen Ordner mit ihrer user_id und darf nur diesen lesen und ändern.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.
-- An den Tabellen ändert sich nichts.

-- 1) Bucket: privat (kein öffentlicher Link), höchstens 1 MB, nur Bilder
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('unterschriften', 'unterschriften', false, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Zeilen-Rechte auf storage.objects: nur der eigene Ordner <user_id>/…
--    storage.foldername(name)[1] ist der erste Ordner im Pfad, also die user_id.
drop policy if exists "unterschrift_lesen" on storage.objects;
create policy "unterschrift_lesen" on storage.objects
  for select to authenticated
  using (bucket_id = 'unterschriften' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "unterschrift_anlegen" on storage.objects;
create policy "unterschrift_anlegen" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'unterschriften' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "unterschrift_aendern" on storage.objects;
create policy "unterschrift_aendern" on storage.objects
  for update to authenticated
  using (bucket_id = 'unterschriften' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'unterschriften' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "unterschrift_loeschen" on storage.objects;
create policy "unterschrift_loeschen" on storage.objects
  for delete to authenticated
  using (bucket_id = 'unterschriften' and (storage.foldername(name))[1] = (select auth.uid())::text);
