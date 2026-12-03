alter table public.profiles
  add column if not exists national_insurance text not null default '';

drop policy if exists "Read own documents" on public.account_documents;
drop policy if exists "Insert own documents" on public.account_documents;
drop policy if exists "Update own documents" on public.account_documents;

create policy "Read own documents" on public.account_documents
  for select using (auth.uid() = account_id or public.is_dashboard_admin());

create policy "Insert own documents" on public.account_documents
  for insert with check (auth.uid() = account_id);

create policy "Update own documents" on public.account_documents
  for update using (auth.uid() = account_id) with check (auth.uid() = account_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('profile-photos', 'profile-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('driver-documents', 'driver-documents', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read profile photos" on storage.objects;
drop policy if exists "Upload own profile photo" on storage.objects;
drop policy if exists "Replace own profile photo" on storage.objects;
drop policy if exists "Read own driver documents" on storage.objects;
drop policy if exists "Upload own driver documents" on storage.objects;
drop policy if exists "Replace own driver documents" on storage.objects;

create policy "Public read profile photos" on storage.objects
  for select to public using (bucket_id = 'profile-photos');

create policy "Upload own profile photo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Replace own profile photo" on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Read own driver documents" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'driver-documents'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin())
  );

create policy "Upload own driver documents" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'driver-documents' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Replace own driver documents" on storage.objects
  for update to authenticated
  using (bucket_id = 'driver-documents' and (storage.foldername(name))[1] = auth.uid()::text);
