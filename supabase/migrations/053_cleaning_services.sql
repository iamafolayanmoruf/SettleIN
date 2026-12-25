create table if not exists public.cleaning_profiles (
  partner_id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null default '',
  business_name text not null default '',
  photo_url text not null default '',
  bio text not null default '',
  years_experience integer not null default 0,
  services text[] not null default '{}',
  areas text[] not null default '{}',
  cities text[] not null default '{}',
  postcodes text[] not null default '{}',
  hourly_pence integer not null default 0,
  verified boolean not null default false,
  active boolean not null default true,
  rating_sum integer not null default 0,
  rating_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.cleaning_bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  phone text not null default '',
  house_number text not null default '',
  street text not null default '',
  flat_number text not null default '',
  area text not null default '',
  city text not null default '',
  county text not null default '',
  postcode text not null default '',
  property_type text not null default '',
  bedrooms text not null default '',
  bathrooms text not null default '',
  cleaning_type text not null default '',
  preferred_date text not null default '',
  preferred_time text not null default '',
  duration_hours integer not null default 1,
  instructions text not null default '',
  source text not null default 'request' check (source in ('search', 'request')),
  status text not null default 'request_submitted',
  payment_status text not null default '',
  amount_pence integer not null default 0,
  cleaner_id uuid references public.profiles (id) on delete set null,
  cleaner_name text not null default '',
  company_name text not null default '',
  quote_note text not null default '',
  arrival_time text not null default '',
  receipt_number text not null default '',
  internal_notes text not null default '',
  completion_notes text not null default '',
  cancel_reason text not null default '',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cleaning_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.cleaning_bookings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  cleaner_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  body text not null default '',
  issue text not null default '',
  photo_path text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists cleaning_bookings_user_idx on public.cleaning_bookings (user_id, created_at desc);
create index if not exists cleaning_bookings_cleaner_idx on public.cleaning_bookings (cleaner_id, created_at desc);
create index if not exists cleaning_bookings_status_idx on public.cleaning_bookings (status, created_at desc);

alter table public.cleaning_profiles enable row level security;
alter table public.cleaning_bookings enable row level security;
alter table public.cleaning_reviews enable row level security;

grant select, insert, update on public.cleaning_profiles to authenticated;
grant select, insert on public.cleaning_bookings to authenticated;
grant select, insert on public.cleaning_reviews to authenticated;
grant select, insert, update, delete on public.cleaning_profiles to service_role;
grant select, insert, update, delete on public.cleaning_bookings to service_role;
grant select, insert, update, delete on public.cleaning_reviews to service_role;

drop policy if exists "Read cleaning profiles" on public.cleaning_profiles;
create policy "Read cleaning profiles" on public.cleaning_profiles
  for select to authenticated
  using (active = true or auth.uid() = partner_id or public.is_dashboard_admin());

drop policy if exists "Cleaner updates own profile" on public.cleaning_profiles;
create policy "Cleaner updates own profile" on public.cleaning_profiles
  for update to authenticated
  using (auth.uid() = partner_id or public.is_dashboard_admin())
  with check (auth.uid() = partner_id or public.is_dashboard_admin());

drop policy if exists "Cleaner inserts own profile" on public.cleaning_profiles;
create policy "Cleaner inserts own profile" on public.cleaning_profiles
  for insert to authenticated
  with check (auth.uid() = partner_id or public.is_dashboard_admin());

drop policy if exists "Read own cleaning bookings" on public.cleaning_bookings;
create policy "Read own cleaning bookings" on public.cleaning_bookings
  for select to authenticated
  using (
    auth.uid() = user_id
    or public.is_dashboard_admin()
    or (auth.uid() = cleaner_id and payment_status = 'paid')
  );

drop policy if exists "Insert own cleaning bookings" on public.cleaning_bookings;
create policy "Insert own cleaning bookings" on public.cleaning_bookings
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Read cleaning reviews" on public.cleaning_reviews;
create policy "Read cleaning reviews" on public.cleaning_reviews
  for select to authenticated
  using (true);

drop policy if exists "Insert own cleaning review" on public.cleaning_reviews;
create policy "Insert own cleaning review" on public.cleaning_reviews
  for insert to authenticated
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cleaning-reviews', 'cleaning-reviews', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880;
