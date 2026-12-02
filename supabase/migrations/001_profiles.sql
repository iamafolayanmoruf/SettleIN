-- Run this once in the Supabase SQL editor.
-- It creates the profile row when a person registers.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null default '',
  other_name text not null default '',
  last_name text not null default '',
  phone text not null default '',
  country_iso text not null default 'GB',
  marketing boolean not null default false,
  account_type text not null default 'individual' check (account_type in ('individual', 'partner')),
  partner_role text not null default '',
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Read own profile" on public.profiles;
drop policy if exists "Insert own profile" on public.profiles;
drop policy if exists "Update own profile" on public.profiles;

create policy "Read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Update own profile" on public.profiles for update using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id, first_name, other_name, last_name, phone, country_iso, marketing, account_type, partner_role
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'other_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'country_iso', 'GB'),
    coalesce((new.raw_user_meta_data->>'marketing')::boolean, false),
    case when new.raw_user_meta_data->>'account_type' = 'partner' then 'partner' else 'individual' end,
    coalesce(new.raw_user_meta_data->>'partner_role', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
