-- Approved partner files stay on the profile for the Support Team only.

drop policy if exists "Read own driver documents" on storage.objects;
create policy "Read own driver documents" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'driver-documents'
    and (
      public.is_dashboard_admin()
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and not exists (
          select 1
          from public.account_documents as document
          where document.account_id = auth.uid()
            and document.file_url = storage.objects.name
            and document.status = 'approved'
        )
      )
    )
  );
