alter table public.profiles
  add column if not exists account_status text not null default 'active';

alter table public.profiles
  add column if not exists verification_status text not null default 'not_submitted';
