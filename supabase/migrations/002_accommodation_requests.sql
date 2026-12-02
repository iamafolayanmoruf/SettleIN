create table if not exists public.accommodation_requests (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text not null,
  city text not null,
  area text not null default '',
  accommodation_type text not null,
  budget text not null,
  move_in_date date not null,
  stay_length text not null,
  occupants text not null,
  furnished text not null,
  bills_included boolean not null default false,
  student boolean not null default false,
  university text not null default '',
  pets text not null,
  parking text not null,
  notes text not null default '',
  status text not null default 'submitted',
  partner_id text not null default '',
  partner_name text not null default '',
  internal_notes text not null default '',
  created_at timestamptz not null default now()
);

alter table public.accommodation_requests enable row level security;

drop policy if exists "Read own accommodation request" on public.accommodation_requests;
drop policy if exists "Insert own accommodation request" on public.accommodation_requests;

create policy "Read own accommodation request" on public.accommodation_requests for select using (auth.uid() = user_id);
create policy "Insert own accommodation request" on public.accommodation_requests for insert with check (auth.uid() = user_id);

create index if not exists accommodation_requests_city_idx on public.accommodation_requests (city);
create index if not exists accommodation_requests_created_idx on public.accommodation_requests (created_at desc);
