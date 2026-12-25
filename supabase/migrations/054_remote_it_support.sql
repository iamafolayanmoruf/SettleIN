create table if not exists public.it_support_technicians (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null default '',
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.it_support_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  device_type text not null,
  device_brand text not null default '',
  device_model text not null default '',
  operating_system text not null default '',
  device_age text not null default '',
  support_types jsonb not null default '[]'::jsonb,
  software_items jsonb not null default '[]'::jsonb,
  software_other text not null default '',
  training_items jsonb not null default '[]'::jsonb,
  other_issue text not null default '',
  description text not null default '',
  support_method text not null default '',
  status text not null default 'awaiting_payment',
  payment_status text not null default 'awaiting_payment',
  scope_acknowledged boolean not null default false,
  technician_email text not null default '',
  technician_name text not null default '',
  appointment_at timestamptz,
  session_link text not null default '',
  work_notes text not null default '',
  actions_taken text not null default '',
  internal_notes text not null default '',
  recommendation text not null default '',
  receipt_number text not null default '',
  payment_reference text not null default '',
  paid_at timestamptz,
  rating integer,
  rating_comment text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.it_support_files (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.it_support_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('source', 'guide')),
  format text not null,
  file_name text not null,
  storage_path text not null,
  file_size integer not null default 0,
  uploaded_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.it_support_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.it_support_requests (id) on delete cascade,
  author_role text not null,
  author_name text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.it_support_quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.it_support_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  recommendation text not null default '',
  description text not null default '',
  amount_pence integer not null default 0 check (amount_pence >= 0),
  status text not null default 'recommended',
  receipt_number text not null default '',
  payment_reference text not null default '',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.it_support_audit_logs (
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

create index if not exists it_support_requests_user_idx on public.it_support_requests (user_id, created_at desc);
create index if not exists it_support_requests_status_idx on public.it_support_requests (status, created_at desc);
create index if not exists it_support_requests_technician_idx on public.it_support_requests (technician_email, created_at desc);
create index if not exists it_support_files_request_idx on public.it_support_files (request_id, created_at desc);
create index if not exists it_support_quotes_request_idx on public.it_support_quotes (request_id, created_at desc);

alter table public.it_support_technicians enable row level security;
alter table public.it_support_requests enable row level security;
alter table public.it_support_files enable row level security;
alter table public.it_support_messages enable row level security;
alter table public.it_support_quotes enable row level security;
alter table public.it_support_audit_logs enable row level security;

grant select on public.it_support_technicians to authenticated;
grant select, insert, update on public.it_support_requests to authenticated;
grant select, insert on public.it_support_files to authenticated;
grant select, insert on public.it_support_messages to authenticated;
grant select, insert, update on public.it_support_quotes to authenticated;
grant select, insert on public.it_support_audit_logs to authenticated;
grant select, insert, update, delete on public.it_support_technicians to service_role;
grant select, insert, update, delete on public.it_support_requests to service_role;
grant select, insert, update, delete on public.it_support_files to service_role;
grant select, insert, update, delete on public.it_support_messages to service_role;
grant select, insert, update, delete on public.it_support_quotes to service_role;
grant select, insert on public.it_support_audit_logs to service_role;

drop policy if exists "Read IT technicians" on public.it_support_technicians;
create policy "Read IT technicians" on public.it_support_technicians
  for select to authenticated
  using (public.is_dashboard_admin() or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "Read own IT support requests" on public.it_support_requests;
create policy "Read own IT support requests" on public.it_support_requests
  for select to authenticated
  using (
    auth.uid() = user_id
    or public.is_dashboard_admin()
    or (
      payment_status = 'paid'
      and lower(technician_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

drop policy if exists "Insert own IT support requests" on public.it_support_requests;
create policy "Insert own IT support requests" on public.it_support_requests
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Update own unpaid IT support requests" on public.it_support_requests;
create policy "Update own unpaid IT support requests" on public.it_support_requests
  for update to authenticated
  using (auth.uid() = user_id and payment_status <> 'paid')
  with check (auth.uid() = user_id);

drop policy if exists "Admin updates IT support requests" on public.it_support_requests;
create policy "Admin updates IT support requests" on public.it_support_requests
  for update to authenticated
  using (public.is_dashboard_admin())
  with check (public.is_dashboard_admin());

drop policy if exists "Read IT support files" on public.it_support_files;
create policy "Read IT support files" on public.it_support_files
  for select to authenticated
  using (
    auth.uid() = user_id
    or public.is_dashboard_admin()
    or exists (
      select 1 from public.it_support_requests request
      where request.id = request_id
        and request.payment_status = 'paid'
        and lower(request.technician_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

drop policy if exists "Insert IT support files" on public.it_support_files;
create policy "Insert IT support files" on public.it_support_files
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Read IT support messages" on public.it_support_messages;
create policy "Read IT support messages" on public.it_support_messages
  for select to authenticated
  using (
    public.is_dashboard_admin()
    or exists (
      select 1 from public.it_support_requests request
      where request.id = request_id
        and (
          request.user_id = auth.uid()
          or (
            request.payment_status = 'paid'
            and lower(request.technician_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
          )
        )
    )
  );

drop policy if exists "Insert IT support messages" on public.it_support_messages;
create policy "Insert IT support messages" on public.it_support_messages
  for insert to authenticated
  with check (
    public.is_dashboard_admin()
    or exists (
      select 1 from public.it_support_requests request
      where request.id = request_id
        and request.payment_status = 'paid'
        and (
          request.user_id = auth.uid()
          or lower(request.technician_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  );

drop policy if exists "Read IT support quotes" on public.it_support_quotes;
create policy "Read IT support quotes" on public.it_support_quotes
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Read IT support audit logs" on public.it_support_audit_logs;
create policy "Read IT support audit logs" on public.it_support_audit_logs
  for select to authenticated
  using (public.is_dashboard_admin());

drop policy if exists "Insert IT support audit logs" on public.it_support_audit_logs;
create policy "Insert IT support audit logs" on public.it_support_audit_logs
  for insert to authenticated
  with check (public.is_dashboard_admin() or auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'it-support-files',
  'it-support-files',
  false,
  26214400,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'video/mp4'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Upload own IT support files" on storage.objects;
create policy "Upload own IT support files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'it-support-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()));

drop policy if exists "Read own IT support files" on storage.objects;
create policy "Read own IT support files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'it-support-files'
    and (
      public.is_dashboard_admin()
      or (storage.foldername(name))[1] = auth.uid()::text
    )
  );

drop policy if exists "Replace own IT support files" on storage.objects;
create policy "Replace own IT support files" on storage.objects
  for update to authenticated
  using (bucket_id = 'it-support-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()))
  with check (bucket_id = 'it-support-files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()));
