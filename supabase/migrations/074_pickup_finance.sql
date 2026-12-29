alter table public.driver_earnings
  add column if not exists gross_pence integer not null default 0,
  add column if not exists commission_pence integer not null default 0,
  add column if not exists tip_pence integer not null default 0,
  add column if not exists payout_reference text not null default '';

create table if not exists public.pickup_finance_events (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null,
  reference text not null default '',
  kind text not null,
  created_at timestamptz not null default now(),
  user_id text not null default '',
  driver_id text not null default '',
  transaction_reference text not null default '',
  amount_pence integer not null default 0
);

alter table public.pickup_finance_events enable row level security;

drop policy if exists "Admins read pickup finance events" on public.pickup_finance_events;
create policy "Admins read pickup finance events"
  on public.pickup_finance_events
  for select
  using (public.is_dashboard_admin());

revoke all on public.pickup_finance_events from public, anon, authenticated;
grant select on public.pickup_finance_events to authenticated;

create or replace function public.record_pickup_finance_event(
  booking_id text,
  reference text,
  kind text,
  user_id text,
  driver_id text,
  transaction_reference text,
  amount_pence integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_dashboard_admin() and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and auth.uid() is null then
    raise exception 'Sign in to record this financial event.';
  end if;
  insert into public.pickup_finance_events (
    booking_id, reference, kind, user_id, driver_id, transaction_reference, amount_pence
  ) values (
    booking_id,
    coalesce(reference, ''),
    kind,
    coalesce(user_id, ''),
    coalesce(driver_id, ''),
    coalesce(transaction_reference, ''),
    greatest(coalesce(amount_pence, 0), 0)
  );
end;
$$;

create or replace function public.record_pickup_earning(
  booking_id text,
  partner uuid,
  amount_pence integer,
  gross_pence integer,
  commission_pence integer,
  tip_pence integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if partner is null or coalesce(amount_pence, 0) < 0 then
    return;
  end if;
  if not public.is_dashboard_admin()
    and coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
    and auth.uid() is distinct from partner then
    raise exception 'This earning can only be recorded for the assigned driver.';
  end if;
  insert into public.driver_earnings (
    booking_id, partner_id, amount_pence, status, completed_at, gross_pence, commission_pence, tip_pence
  ) values (
    booking_id,
    partner,
    greatest(amount_pence, 0),
    'pending',
    now(),
    greatest(coalesce(gross_pence, 0), 0),
    greatest(coalesce(commission_pence, 0), 0),
    greatest(coalesce(tip_pence, 0), 0)
  )
  on conflict (booking_id) do update
    set amount_pence = excluded.amount_pence,
        gross_pence = excluded.gross_pence,
        commission_pence = excluded.commission_pence,
        tip_pence = excluded.tip_pence,
        partner_id = excluded.partner_id
    where public.driver_earnings.status <> 'paid';
end;
$$;

create or replace function public.list_pickup_finance_events()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_dashboard_admin() and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', event.id,
      'bookingId', event.booking_id,
      'reference', event.reference,
      'kind', event.kind,
      'at', event.created_at,
      'userId', event.user_id,
      'driverId', event.driver_id,
      'transactionReference', event.transaction_reference,
      'amountPence', event.amount_pence
    ) order by event.created_at desc)
    from public.pickup_finance_events as event
  ), '[]'::jsonb);
end;
$$;

create or replace function public.list_my_driver_earnings()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Europe/London')::date;
  friday date := public.next_payout_friday(today);
begin
  if uid is null then
    return jsonb_build_object(
      'pendingPence', 0,
      'availablePence', 0,
      'paidPence', 0,
      'tipsPence', 0,
      'completedTrips', 0,
      'nextFriday', friday,
      'items', '[]'::jsonb
    );
  end if;
  return jsonb_build_object(
    'pendingPence', coalesce((select sum(amount_pence) from public.driver_earnings where partner_id = uid and status in ('pending', 'available')), 0),
    'availablePence', coalesce((select sum(amount_pence) from public.driver_earnings where partner_id = uid and status = 'available'), 0),
    'paidPence', coalesce((select sum(amount_pence) from public.driver_earnings where partner_id = uid and status = 'paid'), 0),
    'tipsPence', coalesce((select sum(tip_pence) from public.driver_earnings where partner_id = uid), 0),
    'completedTrips', coalesce((select count(*) from public.driver_earnings where partner_id = uid), 0),
    'nextFriday', friday,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'bookingId', earning.booking_id,
        'reference', coalesce(booking.payload->>'reference', earning.booking_id),
        'amountPence', earning.amount_pence,
        'grossPence', earning.gross_pence,
        'commissionPence', earning.commission_pence,
        'tipPence', earning.tip_pence,
        'tripEarningsPence', greatest(earning.amount_pence - earning.tip_pence, 0),
        'status', case when earning.status = 'paid' then 'paid' when earning.status = 'available' then 'processing' else 'pending' end,
        'payoutOn', earning.payout_on,
        'paidAt', earning.paid_at,
        'payoutReference', earning.payout_reference,
        'completedAt', earning.completed_at,
        'pickup', coalesce(booking.payload #>> '{flight,airportLabel}', 'Airport pickup'),
        'destination', coalesce(booking.payload #>> '{destination,label}', booking.payload #>> '{destination,address}', ''),
        'summary', coalesce(booking.payload #>> '{flight,airportLabel}', 'Airport pickup')
      ) order by earning.completed_at desc)
      from public.driver_earnings as earning
      left join public.pickup_bookings as booking on booking.id = earning.booking_id
      where earning.partner_id = uid
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_pay_partner(partner uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  amount integer := 0;
  mail text := '';
  person text := '';
  payout_ref text := 'PO-' || to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS');
begin
  if not public.payout_admin_allowed() then
    raise exception 'Sign in on the Support Team desk to confirm a payout.';
  end if;
  select coalesce(sum(amount_pence), 0) into amount
  from public.driver_earnings
  where partner_id = partner and status in ('pending', 'available');
  if amount <= 0 then
    raise exception 'This partner has nothing waiting to be paid.';
  end if;
  update public.driver_earnings
  set status = 'paid',
      paid_at = now(),
      confirmed_at = coalesce(confirmed_at, now()),
      payout_reference = payout_ref
  where partner_id = partner and status in ('pending', 'available');
  update public.service_requests as request
  set details = coalesce(request.details, '{}'::jsonb) || jsonb_build_object('earningStatus', 'paid')
  from public.driver_earnings as earning
  where request.id = earning.booking_id
    and earning.partner_id = partner
    and earning.status = 'paid';
  insert into public.pickup_finance_events (booking_id, reference, kind, user_id, driver_id, transaction_reference, amount_pence)
  select earning.booking_id, coalesce(booking.payload->>'reference', earning.booking_id), 'payout_processed', '', partner::text, payout_ref, earning.amount_pence
  from public.driver_earnings as earning
  left join public.pickup_bookings as booking on booking.id = earning.booking_id
  where earning.partner_id = partner and earning.payout_reference = payout_ref;
  select coalesce(email, '') into mail from auth.users where id = partner;
  select trim(concat_ws(' ', nullif(first_name, ''), nullif(last_name, ''))) into person from public.profiles where id = partner;
  insert into public.account_notices (account_id, channel, subject, body, category, href)
  values (
    partner,
    'in_app',
    'You have been paid',
    'SettlingIN has paid £' || trim(to_char(amount / 100.0, 'FM999990.00')) || '. The payment is marked paid on your payouts page.',
    'Payments',
    '/dashboard/payouts'
  );
  return jsonb_build_object('email', mail, 'name', coalesce(nullif(person, ''), 'Partner'), 'amountPence', amount, 'payoutReference', payout_ref);
end;
$$;

revoke all on function public.record_pickup_finance_event(text, text, text, text, text, text, integer) from public, anon;
revoke all on function public.record_pickup_earning(text, uuid, integer, integer, integer, integer) from public, anon;
revoke all on function public.list_pickup_finance_events() from public, anon;
grant execute on function public.record_pickup_finance_event(text, text, text, text, text, text, integer) to authenticated, service_role;
grant execute on function public.record_pickup_earning(text, uuid, integer, integer, integer, integer) to authenticated, service_role;
grant execute on function public.list_pickup_finance_events() to authenticated, service_role;
grant execute on function public.list_my_driver_earnings() to authenticated;
grant execute on function public.admin_pay_partner(uuid) to authenticated, service_role;
