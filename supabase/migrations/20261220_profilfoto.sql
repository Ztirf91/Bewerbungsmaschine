-- Profilfoto für den Lebenslauf.
-- Privater Speicherbereich „profilfotos“. Jede Person hat einen eigenen Ordner mit ihrer user_id
-- und darf nur diesen lesen und ändern.
-- Ausführen im Supabase-Dashboard → SQL Editor. Das Skript kann gefahrlos mehrfach laufen.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profilfotos', 'profilfotos', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "profilfoto_lesen" on storage.objects;
create policy "profilfoto_lesen" on storage.objects
  for select to authenticated
  using (bucket_id = 'profilfotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "profilfoto_anlegen" on storage.objects;
create policy "profilfoto_anlegen" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profilfotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "profilfoto_aendern" on storage.objects;
create policy "profilfoto_aendern" on storage.objects
  for update to authenticated
  using (bucket_id = 'profilfotos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'profilfotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "profilfoto_loeschen" on storage.objects;
create policy "profilfoto_loeschen" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profilfotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
