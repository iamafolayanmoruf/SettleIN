alter table public.profiles
  add column if not exists city text not null default '',
  add column if not exists area text not null default '',
  add column if not exists postcode text not null default '',
  add column if not exists address_line text not null default '',
  add column if not exists nationality text not null default '',
  add column if not exists occupation text not null default '',
  add column if not exists date_of_birth date,
  add column if not exists phone_verified boolean not null default false,
  add column if not exists ai_disabled boolean not null default false,
  add column if not exists suspicious boolean not null default false,
  add column if not exists featured boolean not null default false,
  add column if not exists hidden_from_search boolean not null default false,
  add column if not exists commission_percent numeric,
  add column if not exists business_name text not null default '',
  add column if not exists trading_name text not null default '',
  add column if not exists company_number text not null default '',
  add column if not exists vat_number text not null default '',
  add column if not exists website text not null default '',
  add column if not exists description text not null default '',
  add column if not exists social_links text not null default '',
  add column if not exists services_offered text not null default '',
  add column if not exists pricing_notes text not null default '',
  add column if not exists availability text not null default '',
  add column if not exists working_hours text not null default '',
  add column if not exists cities_covered text not null default '',
  add column if not exists areas_covered text not null default '',
  add column if not exists postcodes_covered text not null default '',
  add column if not exists assigned_agent text not null default '',
  add column if not exists account_manager text not null default '',
  add column if not exists referral_source text not null default '',
  add column if not exists emergency_contact text not null default '',
  add column if not exists avatar_url text not null default '',
  add column if not exists logo_url text not null default '',
  add column if not exists disabled_services text not null default '';

create table if not exists public.admin_notes (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles (id) on delete cascade,
  author text not null default 'super-admin',
  body text not null,
  tags text not null default '',
  follow_up text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_audit (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  admin_name text not null default 'super-admin',
  action text not null,
  target text not null default '',
  account_id uuid,
  previous_value text not null default '',
  next_value text not null default '',
  ip text not null default '',
  device text not null default '',
  status text not null default 'ok'
);

create index if not exists admin_audit_account_idx on public.admin_audit (account_id, at desc);

create table if not exists public.account_documents (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  file_name text not null default '',
  file_url text not null default '',
  status text not null default 'pending',
  review_note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.account_notices (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.profiles (id) on delete cascade,
  channel text not null default 'in_app',
  subject text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.admin_notes enable row level security;
alter table public.admin_audit enable row level security;
alter table public.account_documents enable row level security;
alter table public.account_notices enable row level security;
