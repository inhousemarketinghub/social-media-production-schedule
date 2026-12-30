-- A picture of one's own behind the page (js/backdrop.js): a private bucket. Everybody has a folder of their own there and sees no other, not even an admin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sm-backgrounds', 'sm-backgrounds', false, 3145728, array['image/webp', 'image/jpeg']) on conflict (id) do nothing;
drop policy if exists sm_backgrounds_add on storage.objects;
create policy sm_backgrounds_add on storage.objects for insert to authenticated
  with check (bucket_id = 'sm-backgrounds' and (storage.foldername(name))[1] = auth.uid()::text and public.sm_current_role() is not null);
drop policy if exists sm_backgrounds_read on storage.objects;
create policy sm_backgrounds_read on storage.objects for select to authenticated
  using (bucket_id = 'sm-backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists sm_backgrounds_drop on storage.objects;
create policy sm_backgrounds_drop on storage.objects for delete to authenticated
  using (bucket_id = 'sm-backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);
-- A person's Claude has nothing to do with it.
drop policy if exists sm_backgrounds_claude on storage.objects;
create policy sm_backgrounds_claude on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'sm-backgrounds' or not public.sm_by_claude()) with check (bucket_id <> 'sm-backgrounds' or not public.sm_by_claude());
