alter table public.account_documents
  add column if not exists updated_at timestamptz not null default now();

drop policy if exists "Delete own driver documents" on storage.objects;
create policy "Delete own driver documents" on storage.objects
  for delete to authenticated
  using (bucket_id = 'driver-documents' and (storage.foldername(name))[1] = auth.uid()::text);
