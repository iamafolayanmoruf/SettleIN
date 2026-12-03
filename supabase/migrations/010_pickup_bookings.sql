create table if not exists public.pickup_bookings (
  id text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.pickup_bookings enable row level security;

create index if not exists pickup_bookings_created_idx on public.pickup_bookings (created_at desc);
