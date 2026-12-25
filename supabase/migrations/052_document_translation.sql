create table if not exists public.document_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  service_type text not null,
  service_other text not null default '',
  document_type text not null default '',
  document_title text not null default '',
  original_language text not null default '',
  target_language text not null default '',
  instructions text not null default '',
  status text not null default 'payment_pending',
  payment_status text not null default 'payment_pending',
  assigned_to text not null default '',
  assigned_name text not null default '',
  response text not null default '',
  internal_notes text not null default '',
  receipt_number text not null default '',
  payment_reference text not null default '',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.document_files (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.document_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('source', 'delivered')),
  format text not null,
  file_name text not null,
  storage_path text not null,
  file_size integer not null default 0,
  uploaded_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.document_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.document_requests (id) on delete cascade,
  author_role text not null,
  author_name text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.document_downloads (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.document_requests (id) on delete cascade,
  file_id uuid references public.document_files (id) on delete set null,
  user_id uuid,
  actor_email text not null default '',
  action text not null default 'download',
  created_at timestamptz not null default now()
);

create table if not exists public.document_audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  request_id uuid,
  actor_email text not null default '',
  event_type text not null,
  event_source text not null default '',
  previous_status text not null default '',
  new_status text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists document_requests_user_idx on public.document_requests (user_id, created_at desc);
create index if not exists document_requests_status_idx on public.document_requests (status, created_at desc);
create index if not exists document_files_request_idx on public.document_files (request_id, created_at desc);

alter table public.document_requests enable row level security;
alter table public.document_files enable row level security;
alter table public.document_messages enable row level security;
alter table public.document_downloads enable row level security;
alter table public.document_audit_logs enable row level security;

grant select, insert, update on public.document_requests to authenticated;
grant select, insert on public.document_files to authenticated;
grant select, insert on public.document_messages to authenticated;
grant select, insert on public.document_downloads to authenticated;
grant select, insert on public.document_audit_logs to authenticated;
grant select, insert, update, delete on public.document_requests to service_role;
grant select, insert, update, delete on public.document_files to service_role;
grant select, insert, update, delete on public.document_messages to service_role;
grant select, insert, update, delete on public.document_downloads to service_role;
grant select, insert on public.document_audit_logs to service_role;

drop policy if exists "Read own document requests" on public.document_requests;
create policy "Read own document requests" on public.document_requests
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Insert own document requests" on public.document_requests;
create policy "Insert own document requests" on public.document_requests
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Admin updates document requests" on public.document_requests;
create policy "Admin updates document requests" on public.document_requests
  for update to authenticated
  using (public.is_dashboard_admin())
  with check (public.is_dashboard_admin());

drop policy if exists "Read own document files" on public.document_files;
create policy "Read own document files" on public.document_files
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Insert own document files" on public.document_files;
create policy "Insert own document files" on public.document_files
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Read document messages" on public.document_messages;
create policy "Read document messages" on public.document_messages
  for select to authenticated
  using (
    public.is_dashboard_admin()
    or exists (select 1 from public.document_requests request where request.id = request_id and request.user_id = auth.uid())
  );

drop policy if exists "Insert document messages" on public.document_messages;
create policy "Insert document messages" on public.document_messages
  for insert to authenticated
  with check (
    public.is_dashboard_admin()
    or exists (select 1 from public.document_requests request where request.id = request_id and request.user_id = auth.uid())
  );

drop policy if exists "Read document downloads" on public.document_downloads;
create policy "Read document downloads" on public.document_downloads
  for select to authenticated
  using (public.is_dashboard_admin() or auth.uid() = user_id);

drop policy if exists "Insert document downloads" on public.document_downloads;
create policy "Insert document downloads" on public.document_downloads
  for insert to authenticated
  with check (public.is_dashboard_admin() or auth.uid() = user_id);

drop policy if exists "Read document audit logs" on public.document_audit_logs;
create policy "Read document audit logs" on public.document_audit_logs
  for select to authenticated
  using (public.is_dashboard_admin());

drop policy if exists "Insert document audit logs" on public.document_audit_logs;
create policy "Insert document audit logs" on public.document_audit_logs
  for insert to authenticated
  with check (public.is_dashboard_admin() or auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'document-files',
  'document-files',
  false,
  26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'text/plain'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Upload own document files" on storage.objects;
create policy "Upload own document files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'document-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()));

drop policy if exists "Read own source document files" on storage.objects;
create policy "Read own source document files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'document-files'
    and (
      public.is_dashboard_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and name like '%/source-%')
    )
  );

drop policy if exists "Replace own document files" on storage.objects;
create policy "Replace own document files" on storage.objects
  for update to authenticated
  using (bucket_id = 'document-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()))
  with check (bucket_id = 'document-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()));
