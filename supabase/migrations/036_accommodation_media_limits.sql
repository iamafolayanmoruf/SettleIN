update storage.buckets
set file_size_limit = 26214400
where id = 'accommodation-media';

drop policy if exists "Support team uploads accommodation media" on storage.objects;
create policy "Support team uploads accommodation media"
on storage.objects for insert to authenticated
with check (bucket_id = 'accommodation-media' and public.is_dashboard_admin());

drop policy if exists "Support team updates accommodation media" on storage.objects;
create policy "Support team updates accommodation media"
on storage.objects for update to authenticated
using (bucket_id = 'accommodation-media' and public.is_dashboard_admin())
with check (bucket_id = 'accommodation-media' and public.is_dashboard_admin());

drop policy if exists "Public reads accommodation media" on storage.objects;
create policy "Public reads accommodation media"
on storage.objects for select to public
using (bucket_id = 'accommodation-media');
