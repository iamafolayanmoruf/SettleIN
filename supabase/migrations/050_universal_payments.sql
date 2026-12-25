create table if not exists public.platform_payments (
  id text primary key,
  user_id uuid references auth.users (id) on delete set null,
  email text not null default '',
  full_name text not null default '',
  service text not null,
  request_id text not null default '',
  amount_pence integer not null check (amount_pence > 0),
  currency text not null default 'gbp',
  status text not null default 'payment_pending',
  provider text not null default 'stripe',
  payment_reference text not null unique,
  transaction_id text not null default '',
  provider_session_id text not null default '',
  receipt_number text not null default '',
  refund_status text not null default '',
  refund_amount_pence integer not null default 0,
  duplicate boolean not null default false,
  unmatched boolean not null default false,
  reconciliation_status text not null default 'pending',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_webhook_events (
  id text primary key,
  provider text not null,
  event_type text not null,
  payment_id text,
  result text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.platform_payment_audits (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default '',
  user_id uuid,
  request_id text not null default '',
  service text not null default '',
  provider text not null default '',
  transaction_id text not null default '',
  payment_reference text not null default '',
  event_type text not null,
  previous_status text not null default '',
  new_status text not null default '',
  result text not null default '',
  admin_action text not null default '',
  ip_address text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists platform_payments_user_idx on public.platform_payments (user_id, created_at desc);
create index if not exists platform_payments_service_idx on public.platform_payments (service, status, created_at desc);
create index if not exists platform_payments_request_idx on public.platform_payments (request_id, created_at desc);
create index if not exists platform_webhook_events_created_idx on public.platform_webhook_events (created_at desc);

alter table public.platform_payments enable row level security;
alter table public.platform_webhook_events enable row level security;
alter table public.platform_payment_audits enable row level security;

grant select, insert, update on public.platform_payments to authenticated;
grant select on public.platform_webhook_events to authenticated;
grant select, insert on public.platform_payment_audits to authenticated;
grant select, insert, update, delete on public.platform_payments to service_role;
grant select, insert, update, delete on public.platform_webhook_events to service_role;
grant select, insert on public.platform_payment_audits to service_role;

drop policy if exists "Read own platform payments" on public.platform_payments;
create policy "Read own platform payments" on public.platform_payments
  for select to authenticated
  using ((select auth.uid()) = user_id or public.is_dashboard_admin());

drop policy if exists "Admin reads platform webhook events" on public.platform_webhook_events;
create policy "Admin reads platform webhook events" on public.platform_webhook_events
  for select to authenticated
  using (public.is_dashboard_admin());

drop policy if exists "Insert own platform payments" on public.platform_payments;
create policy "Insert own platform payments" on public.platform_payments
  for insert to authenticated
  with check ((select auth.uid()) = user_id or public.is_dashboard_admin());

drop policy if exists "Update own platform payments" on public.platform_payments;
create policy "Update own platform payments" on public.platform_payments
  for update to authenticated
  using ((select auth.uid()) = user_id or public.is_dashboard_admin())
  with check ((select auth.uid()) = user_id or public.is_dashboard_admin());

drop policy if exists "Read platform payment audits" on public.platform_payment_audits;
create policy "Read platform payment audits" on public.platform_payment_audits
  for select to authenticated
  using (public.is_dashboard_admin() or (select auth.uid()) = user_id);

drop policy if exists "Insert own platform payment audits" on public.platform_payment_audits;
create policy "Insert own platform payment audits" on public.platform_payment_audits
  for insert to authenticated
  with check (public.is_dashboard_admin() or (select auth.uid()) = user_id or user_id is null);

create or replace function public.platform_payments_guard()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.is_dashboard_admin() then
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'A payment cannot be moved to another account.';
  end if;
  if new.status in ('paid', 'refunded', 'partially_refunded', 'chargeback_under_review', 'chargeback_won', 'chargeback_lost')
     and old.status is distinct from new.status then
    raise exception 'Payment can be confirmed only after a verified payment.';
  end if;
  if new.amount_pence is distinct from old.amount_pence or new.currency is distinct from old.currency then
    raise exception 'A member cannot change the payment amount.';
  end if;
  return new;
end;
$$;

drop trigger if exists platform_payments_guard on public.platform_payments;
create trigger platform_payments_guard
before update on public.platform_payments
for each row execute function public.platform_payments_guard();

create or replace function public.platform_payment_audits_immutable()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  raise exception 'Payment audit logs cannot be changed.';
end;
$$;

drop trigger if exists platform_payment_audits_immutable on public.platform_payment_audits;
create trigger platform_payment_audits_immutable
before update or delete on public.platform_payment_audits
for each row execute function public.platform_payment_audits_immutable();
