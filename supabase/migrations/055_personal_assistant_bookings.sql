create table if not exists public.assistant_profiles (
  partner_id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null default '',
  photo_url text not null default '',
  bio text not null default '',
  years_experience integer not null default 0,
  cities text[] not null default '{}',
  areas text[] not null default '{}',
  hourly_pence integer not null default 0,
  phone text not null default '',
  email text not null default '',
  verified boolean not null default false,
  active boolean not null default true,
  rating_sum integer not null default 0,
  rating_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.assistant_bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  phone text not null default '',
  city text not null default '',
  address text not null default '',
  preferred_date text not null default '',
  task_description text not null default '',
  source text not null default 'request' check (source in ('search', 'request')),
  status text not null default 'searching',
  payment_status text not null default '',
  amount_pence integer not null default 0,
  assistant_id uuid references public.profiles (id) on delete set null,
  assistant_name text not null default '',
  assistant_photo text not null default '',
  assistant_years integer not null default 0,
  appointment_time text not null default '',
  user_note text not null default '',
  internal_notes text not null default '',
  receipt_number text not null default '',
  assistant_phone text not null default '',
  assistant_email text not null default '',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists assistant_bookings_user_idx on public.assistant_bookings (user_id, created_at desc);
create index if not exists assistant_bookings_status_idx on public.assistant_bookings (status, created_at desc);
create index if not exists assistant_bookings_assistant_idx on public.assistant_bookings (assistant_id, created_at desc);

alter table public.assistant_profiles enable row level security;
alter table public.assistant_bookings enable row level security;

revoke all on public.assistant_profiles from anon, authenticated;
revoke all on public.assistant_bookings from anon, authenticated;
grant select (
  partner_id, display_name, photo_url, bio, years_experience, cities, areas,
  hourly_pence, verified, active, rating_sum, rating_count, updated_at
) on public.assistant_profiles to authenticated;
grant insert, update on public.assistant_profiles to authenticated;
grant select, insert, update on public.assistant_bookings to authenticated;
grant select, insert, update, delete on public.assistant_profiles to service_role;
grant select, insert, update, delete on public.assistant_bookings to service_role;

drop policy if exists "Read active assistant profiles" on public.assistant_profiles;
create policy "Read active assistant profiles" on public.assistant_profiles
  for select to authenticated
  using (active = true or public.is_dashboard_admin() or partner_id = auth.uid());

drop policy if exists "Admins write assistant profiles" on public.assistant_profiles;
create policy "Admins write assistant profiles" on public.assistant_profiles
  for insert to authenticated
  with check (public.is_dashboard_admin());

drop policy if exists "Admins update assistant profiles" on public.assistant_profiles;
create policy "Admins update assistant profiles" on public.assistant_profiles
  for update to authenticated
  using (public.is_dashboard_admin())
  with check (public.is_dashboard_admin());

drop policy if exists "Read own assistant bookings" on public.assistant_bookings;
create policy "Read own assistant bookings" on public.assistant_bookings
  for select to authenticated
  using (
    auth.uid() = user_id
    or public.is_dashboard_admin()
    or (payment_status = 'paid' and assistant_id = auth.uid())
  );

drop policy if exists "Insert own assistant bookings" on public.assistant_bookings;
create policy "Insert own assistant bookings" on public.assistant_bookings
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Admins update assistant bookings" on public.assistant_bookings;
create policy "Admins update assistant bookings" on public.assistant_bookings
  for update to authenticated
  using (public.is_dashboard_admin())
  with check (public.is_dashboard_admin());
