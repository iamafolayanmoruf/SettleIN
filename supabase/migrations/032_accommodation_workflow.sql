alter table public.accommodation_requests
  add column if not exists workflow jsonb not null default '{}'::jsonb;

insert into storage.buckets (id, name, public)
values ('accommodation-media', 'accommodation-media', true)
on conflict (id) do nothing;
