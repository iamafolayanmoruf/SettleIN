create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  title text not null,
  body text not null default '',
  href text not null default '/admin',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  audience text not null,
  filter text not null default '',
  subject text not null,
  body text not null,
  scheduled_for timestamptz,
  sent_at timestamptz,
  sent_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  reporter_name text not null default '',
  reporter_email text not null default '',
  reported_name text not null default '',
  description text not null,
  evidence_url text not null default '',
  priority text not null default 'normal',
  assignee text not null default '',
  status text not null default 'new',
  reply text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  email text not null default '',
  topic text not null default 'Support',
  status text not null default 'open',
  priority text not null default 'normal',
  assignee text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  first_response_at timestamptz,
  resolved_at timestamptz
);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author text not null,
  body text not null,
  internal boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_staff (
  email text primary key,
  full_name text not null default '',
  role text not null,
  title text not null default '',
  department text not null default '',
  phone text not null default '',
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.platform_settings (
  id integer primary key default 1,
  document jsonb not null default '{}'::jsonb
);

alter table public.admin_audit add column if not exists archived boolean not null default false;
alter table public.admin_audit add column if not exists admin_role text not null default '';

alter table public.admin_notifications enable row level security;
alter table public.broadcasts enable row level security;
alter table public.reports enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.admin_staff enable row level security;
alter table public.platform_settings enable row level security;

drop policy if exists "Read own staff row" on public.admin_staff;
create policy "Read own staff row" on public.admin_staff for select using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

create or replace function public.protect_admin_audit()
returns trigger
language plpgsql
as $$
begin
  if current_setting('settlingin.audit_write', true) = 'allow' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then return new; end if;
  raise exception 'Audit records cannot be edited';
end;
$$;

drop trigger if exists protect_admin_audit on public.admin_audit;
create trigger protect_admin_audit
before update or delete on public.admin_audit
for each row execute function public.protect_admin_audit();

create or replace function public.archive_admin_audit(target uuid, actor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('settlingin.audit_write', 'allow', true);
  update public.admin_audit set archived = true where id = target;
  insert into public.admin_audit (admin_name, admin_role, action, target, previous_value, next_value, status)
  values (actor, 'super-admin', 'archive-audit', target::text, 'visible', 'archived', 'ok');
end;
$$;
