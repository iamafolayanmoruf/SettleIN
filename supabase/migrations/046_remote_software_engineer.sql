create table if not exists public.sponsorship_settings (
  id integer primary key default 1 check (id = 1),
  price_pence integer not null default 0 check (price_pence >= 0),
  updated_at timestamptz not null default now()
);

insert into public.sponsorship_settings (id, price_pence)
values (1, 0)
on conflict (id) do nothing;

create table if not exists public.sponsorship_payments (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  amount_pence integer not null check (amount_pence > 0),
  status text not null default 'awaiting_payment',
  stripe_session_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.sponsorship_codes (
  id text primary key,
  code text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  payment_id text not null references public.sponsorship_payments (id) on delete cascade,
  used_at timestamptz,
  used_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create table if not exists public.sponsorship_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code_id text not null references public.sponsorship_codes (id),
  unlocked_at timestamptz not null default now()
);

create table if not exists public.sponsorship_updates (
  id text primary key,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.sponsorship_settings enable row level security;
alter table public.sponsorship_payments enable row level security;
alter table public.sponsorship_codes enable row level security;
alter table public.sponsorship_access enable row level security;
alter table public.sponsorship_updates enable row level security;

drop policy if exists "Read sponsorship price" on public.sponsorship_settings;
create policy "Read sponsorship price" on public.sponsorship_settings
  for select using (auth.uid() is not null or public.is_dashboard_admin());

drop policy if exists "Admin writes sponsorship price" on public.sponsorship_settings;
create policy "Admin writes sponsorship price" on public.sponsorship_settings
  for all using (public.is_dashboard_admin()) with check (public.is_dashboard_admin());

drop policy if exists "Read own sponsorship payments" on public.sponsorship_payments;
create policy "Read own sponsorship payments" on public.sponsorship_payments
  for select using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Insert own sponsorship payments" on public.sponsorship_payments;
create policy "Insert own sponsorship payments" on public.sponsorship_payments
  for insert with check (auth.uid() = user_id);

drop policy if exists "Admin updates sponsorship payments" on public.sponsorship_payments;
create policy "Admin updates sponsorship payments" on public.sponsorship_payments
  for update using (public.is_dashboard_admin()) with check (public.is_dashboard_admin());

drop policy if exists "Admin reads sponsorship codes" on public.sponsorship_codes;
create policy "Admin reads sponsorship codes" on public.sponsorship_codes
  for select using (public.is_dashboard_admin());

drop policy if exists "Admin writes sponsorship codes" on public.sponsorship_codes;
create policy "Admin writes sponsorship codes" on public.sponsorship_codes
  for all using (public.is_dashboard_admin()) with check (public.is_dashboard_admin());

drop policy if exists "Read own sponsorship access" on public.sponsorship_access;
create policy "Read own sponsorship access" on public.sponsorship_access
  for select using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Read sponsorship updates when unlocked" on public.sponsorship_updates;
create policy "Read sponsorship updates when unlocked" on public.sponsorship_updates
  for select using (
    public.is_dashboard_admin()
    or exists (select 1 from public.sponsorship_access where user_id = auth.uid())
  );

drop policy if exists "Admin writes sponsorship updates" on public.sponsorship_updates;
create policy "Admin writes sponsorship updates" on public.sponsorship_updates
  for all using (public.is_dashboard_admin()) with check (public.is_dashboard_admin());

create or replace function public.redeem_sponsorship_code(input_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  found public.sponsorship_codes%rowtype;
  updated integer;
begin
  if auth.uid() is null then
    return 'Sign in to use a code.';
  end if;
  select * into found
  from public.sponsorship_codes
  where code = upper(trim(input_code))
  for update;
  if found.id is null then
    return 'That code is not valid.';
  end if;
  if found.used_at is not null then
    return 'That code has already been used.';
  end if;
  if found.user_id <> auth.uid() then
    return 'That code belongs to another account.';
  end if;
  update public.sponsorship_codes
  set used_at = now(), used_by = auth.uid()
  where id = found.id and used_at is null;
  get diagnostics updated = row_count;
  if updated <> 1 then
    return 'That code has already been used.';
  end if;
  insert into public.sponsorship_access (user_id, code_id)
  values (auth.uid(), found.id)
  on conflict (user_id) do nothing;
  return 'ok';
end;
$$;

revoke all on function public.redeem_sponsorship_code(text) from public;
grant execute on function public.redeem_sponsorship_code(text) to authenticated;

grant select on public.sponsorship_settings to authenticated;
grant select, insert on public.sponsorship_payments to authenticated;
grant select on public.sponsorship_access to authenticated;
grant select on public.sponsorship_updates to authenticated;
grant select, insert, update, delete on public.sponsorship_settings to authenticated;
grant select, insert, update, delete on public.sponsorship_payments to authenticated;
grant select, insert, update, delete on public.sponsorship_codes to authenticated;
grant select, insert, update, delete on public.sponsorship_access to authenticated;
grant select, insert, update, delete on public.sponsorship_updates to authenticated;
