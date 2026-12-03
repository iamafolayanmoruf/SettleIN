alter table public.accommodation_requests
  add column if not exists roommate text not null default 'no';
