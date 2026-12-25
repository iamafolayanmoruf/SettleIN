create table if not exists public.cv_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  option text not null check (option in ('existing_cv', 'new_cv')),
  job_title text not null default '',
  industry text not null default '',
  job_description text not null default '',
  additional_information text not null default '',
  questionnaire jsonb not null default '{}'::jsonb,
  status text not null default 'payment_pending',
  payment_status text not null default 'payment_pending',
  assigned_to text not null default '',
  assigned_name text not null default '',
  review text not null default '',
  interview_suggestions text not null default '',
  recommendations text not null default '',
  internal_notes text not null default '',
  refund_status text not null default '',
  chargeback_status text not null default '',
  work_started_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cv_files (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.cv_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('source', 'delivered')),
  format text not null,
  file_name text not null,
  storage_path text not null,
  uploaded_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.cv_payments (
  id text primary key,
  request_id uuid references public.cv_requests (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  email text not null default '',
  amount_pence integer not null check (amount_pence > 0),
  currency text not null default 'gbp',
  status text not null default 'payment_pending',
  method text not null default '',
  stripe_session_id text,
  stripe_payment_intent text,
  transaction_reference text not null default '',
  receipt_number text not null default '',
  paid_at timestamptz,
  failed_at timestamptz,
  refund_status text not null default '',
  refund_amount_pence integer not null default 0,
  refunded_at timestamptz,
  duplicate boolean not null default false,
  unmatched boolean not null default false,
  reconciliation_status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cv_refunds (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.cv_requests (id) on delete cascade,
  payment_id text references public.cv_payments (id) on delete set null,
  user_id uuid not null references auth.users (id) on delete cascade,
  reason text not null,
  comments text not null default '',
  status text not null default 'refund_requested',
  admin_note text not null default '',
  decided_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cv_webhook_events (
  id text primary key,
  event_type text not null,
  result text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.cv_audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  request_id uuid,
  payment_id text,
  transaction_reference text not null default '',
  event_type text not null,
  event_source text not null,
  previous_status text not null default '',
  new_status text not null default '',
  admin_action text not null default '',
  ip_address text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.cv_downloads (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.cv_requests (id) on delete cascade,
  file_id uuid not null references public.cv_files (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.cv_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.cv_requests (id) on delete cascade,
  author_role text not null,
  author_name text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists cv_requests_user_idx on public.cv_requests (user_id, created_at desc);
create index if not exists cv_requests_status_idx on public.cv_requests (status, paid_at desc);
create index if not exists cv_payments_request_idx on public.cv_payments (request_id, created_at desc);
create index if not exists cv_files_request_idx on public.cv_files (request_id, created_at desc);

alter table public.cv_requests enable row level security;
alter table public.cv_files enable row level security;
alter table public.cv_payments enable row level security;
alter table public.cv_refunds enable row level security;
alter table public.cv_webhook_events enable row level security;
alter table public.cv_audit_logs enable row level security;
alter table public.cv_downloads enable row level security;
alter table public.cv_messages enable row level security;

grant select, insert, update on public.cv_requests to authenticated;
grant select, insert on public.cv_files to authenticated;
grant select, insert, update on public.cv_payments to authenticated;
grant select, insert, update on public.cv_refunds to authenticated;
grant select on public.cv_webhook_events to authenticated;
grant select, insert on public.cv_audit_logs to authenticated;
grant select, insert on public.cv_downloads to authenticated;
grant select, insert on public.cv_messages to authenticated;
grant select, insert, update, delete on public.cv_requests to service_role;
grant select, insert, update, delete on public.cv_files to service_role;
grant select, insert, update, delete on public.cv_payments to service_role;
grant select, insert, update, delete on public.cv_refunds to service_role;
grant select, insert, update, delete on public.cv_webhook_events to service_role;
grant select, insert on public.cv_audit_logs to service_role;
grant select, insert, update, delete on public.cv_downloads to service_role;
grant select, insert, update, delete on public.cv_messages to service_role;

drop policy if exists "Read own cv requests" on public.cv_requests;
create policy "Read own cv requests" on public.cv_requests
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Insert own cv requests" on public.cv_requests;
create policy "Insert own cv requests" on public.cv_requests
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Update own pending cv requests" on public.cv_requests;
create policy "Update own pending cv requests" on public.cv_requests
  for update to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin())
  with check (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Read own cv files" on public.cv_files;
create policy "Read own cv files" on public.cv_files
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Insert own cv files" on public.cv_files;
create policy "Insert own cv files" on public.cv_files
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Read own cv payments" on public.cv_payments;
create policy "Read own cv payments" on public.cv_payments
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Insert own cv payments" on public.cv_payments;
create policy "Insert own cv payments" on public.cv_payments
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Update own cv payments" on public.cv_payments;
create policy "Update own cv payments" on public.cv_payments
  for update to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin())
  with check (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Read own cv refunds" on public.cv_refunds;
create policy "Read own cv refunds" on public.cv_refunds
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Insert own cv refunds" on public.cv_refunds;
create policy "Insert own cv refunds" on public.cv_refunds
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Admin updates cv refunds" on public.cv_refunds;
create policy "Admin updates cv refunds" on public.cv_refunds
  for update to authenticated
  using (public.is_dashboard_admin())
  with check (public.is_dashboard_admin());

drop policy if exists "Admin reads cv webhook events" on public.cv_webhook_events;
create policy "Admin reads cv webhook events" on public.cv_webhook_events
  for select to authenticated
  using (public.is_dashboard_admin());

drop policy if exists "Read cv audit logs" on public.cv_audit_logs;
create policy "Read cv audit logs" on public.cv_audit_logs
  for select to authenticated
  using (public.is_dashboard_admin() or auth.uid() = user_id);

drop policy if exists "Insert cv audit logs" on public.cv_audit_logs;
create policy "Insert cv audit logs" on public.cv_audit_logs
  for insert to authenticated
  with check (public.is_dashboard_admin() or auth.uid() = user_id);

drop policy if exists "Read own cv downloads" on public.cv_downloads;
create policy "Read own cv downloads" on public.cv_downloads
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Insert own cv downloads" on public.cv_downloads;
create policy "Insert own cv downloads" on public.cv_downloads
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Read own cv messages" on public.cv_messages;
create policy "Read own cv messages" on public.cv_messages
  for select to authenticated
  using (
    public.is_dashboard_admin()
    or exists (select 1 from public.cv_requests request where request.id = request_id and request.user_id = auth.uid())
  );

drop policy if exists "Insert cv messages" on public.cv_messages;
create policy "Insert cv messages" on public.cv_messages
  for insert to authenticated
  with check (
    public.is_dashboard_admin()
    or exists (select 1 from public.cv_requests request where request.id = request_id and request.user_id = auth.uid())
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cv-documents',
  'cv-documents',
  false,
  10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/rtf',
    'text/rtf',
    'text/plain'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Upload own cv documents" on storage.objects;
create policy "Upload own cv documents" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'cv-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()));

drop policy if exists "Read own cv documents" on storage.objects;
create policy "Read own cv documents" on storage.objects
  for select to authenticated
  using (bucket_id = 'cv-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()));

drop policy if exists "Replace own cv documents" on storage.objects;
create policy "Replace own cv documents" on storage.objects
  for update to authenticated
  using (bucket_id = 'cv-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()))
  with check (bucket_id = 'cv-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_dashboard_admin()));
