create table if not exists public.driver_earnings (
  booking_id text primary key,
  partner_id uuid not null,
  amount_pence integer not null check (amount_pence >= 0),
  status text not null default 'pending' check (status in ('pending', 'available', 'paid')),
  completed_at timestamptz not null default now(),
  confirmed_at timestamptz,
  paid_at timestamptz,
  payout_on date
);

alter table public.driver_earnings enable row level security;

drop policy if exists "Driver reads own earnings" on public.driver_earnings;
create policy "Driver reads own earnings"
  on public.driver_earnings
  for select
  using (partner_id = auth.uid() or public.is_dashboard_admin());

revoke all on public.driver_earnings from public, anon;
grant select on public.driver_earnings to authenticated;

create or replace function public.next_payout_friday(from_day date)
returns date
language sql
immutable
as $$
  select from_day + ((5 - extract(isodow from from_day)::int + 7) % 7);
$$;

create or replace function public.pickup_request_details(payload jsonb)
returns jsonb
language sql
immutable
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'pickupDate', payload #>> '{flight,arrivalDate}',
    'pickupTime', payload #>> '{flight,arrivalTime}',
    'airport', payload #>> '{flight,airportLabel}',
    'flight', nullif(trim(concat_ws(' ', payload #>> '{flight,airline}', payload #>> '{flight,flightNumber}')), ''),
    'dropOff', coalesce(nullif(payload #>> '{destination,label}', ''), payload #>> '{destination,address}'),
    'passengers', payload #>> '{flight,passengers}',
    'luggage', nullif(trim(concat_ws(', ',
      case when coalesce(payload #>> '{flight,largeBags}', '') <> '' then (payload #>> '{flight,largeBags}') || ' large bags' else null end,
      case when coalesce(payload #>> '{flight,cabinBags}', '') <> '' then (payload #>> '{flight,cabinBags}') || ' cabin bags' else null end
    )), ''),
    'phone', payload #>> '{passenger,phone}',
    'driverName', nullif(payload #>> '{driver,name}', ''),
    'driverPhone', nullif(payload #>> '{driver,phone}', ''),
    'driverPlate', nullif(payload #>> '{driver,registration}', ''),
    'fare', case
      when coalesce(payload->>'totalPence', '') ~ '^[0-9]+$'
      then '£' || trim(to_char((payload->>'totalPence')::numeric / 100, 'FM999990.00'))
      else null
    end
  ));
$$;

create or replace function public.save_pickup_booking(booking_id text, payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  fresh boolean;
  rider uuid := auth.uid();
  mail text := lower(coalesce(payload #>> '{passenger,email}', ''));
  label text := trim(coalesce(payload #>> '{passenger,firstName}', '') || ' ' || coalesce(payload #>> '{passenger,lastName}', ''));
  place text := coalesce(payload #>> '{flight,airportLabel}', '');
begin
  fresh := not exists (select 1 from public.pickup_bookings where id = booking_id);
  insert into public.pickup_bookings (id, payload, created_at)
  values (booking_id, payload, coalesce(case when coalesce(payload->>'createdAt', '') ~ '^\d{4}-' then (payload->>'createdAt')::timestamptz else null end, now()))
  on conflict (id) do update set payload = excluded.payload;
  if fresh then
    insert into public.service_requests (id, user_id, email, full_name, kind, title, summary, details)
    values (
      booking_id,
      rider,
      mail,
      label,
      'pickup',
      'Airport pickup',
      left(trim(both ' ·' from concat_ws(' · ', nullif(label, ''), place, payload #>> '{destination,label}')), 500),
      public.pickup_request_details(payload)
    )
    on conflict (id) do nothing;
    perform public.notify_admins('pickup', 'Airport pickup from ' || coalesce(nullif(label, ''), 'a passenger'), place, '/admin/pickups', booking_id);
  end if;
  update public.service_requests
  set details = coalesce(details, '{}'::jsonb) || public.pickup_request_details(payload)
  where id = booking_id;
  if coalesce(payload->>'status', '') = 'cancelled' then
    update public.service_requests
    set status = 'cancelled',
        closed_at = coalesce(closed_at, now())
    where id = booking_id
      and status not in ('closed', 'completed', 'cancelled');
    update public.admin_notifications set read = true where request_id = booking_id;
  end if;
end;
$$;

update public.service_requests as request
set details = coalesce(request.details, '{}'::jsonb) || public.pickup_request_details(booking.payload)
from public.pickup_bookings as booking
where request.id = booking.id
  and request.kind = 'pickup';

create or replace function public.driver_complete_trip(job_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  driver jsonb := public.driver_snapshot();
  booking public.pickup_bookings%rowtype;
  amount integer;
  earning public.driver_earnings%rowtype;
begin
  if driver is null then
    raise exception 'Only an approved driver partner can complete a trip.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  if booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  if booking.payload->>'status' in ('cancelled', 'awaiting_payment', 'pending_driver') then
    raise exception 'This trip is not ready to be marked as delivered.';
  end if;
  amount := case when coalesce(booking.payload->>'totalPence', '') ~ '^[0-9]+$' then (booking.payload->>'totalPence')::int else 0 end;
  update public.pickup_bookings
  set payload = jsonb_set(booking.payload, '{status}', '"completed"')
  where id = booking.id;
  update public.service_requests
  set status = 'completed',
      assignee = coalesce(nullif(driver->>'name', ''), assignee),
      details = coalesce(details, '{}'::jsonb) || public.pickup_request_details(jsonb_set(booking.payload, '{status}', '"completed"')) || jsonb_build_object('earningStatus', 'pending')
  where id = booking.id;
  insert into public.driver_earnings (booking_id, partner_id, amount_pence, status)
  values (booking.id, uid, amount, 'pending')
  on conflict (booking_id) do nothing;
  select * into earning from public.driver_earnings where booking_id = booking.id;
  return jsonb_build_object('bookingId', earning.booking_id, 'status', earning.status, 'amountPence', earning.amount_pence);
end;
$$;

create or replace function public.confirm_driver_earning(booking_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  earning public.driver_earnings%rowtype;
  friday date := public.next_payout_friday((now() at time zone 'Europe/London')::date);
begin
  if not public.is_dashboard_admin() then
    raise exception 'Sign in on the Support Team desk to confirm funds.';
  end if;
  select * into earning from public.driver_earnings where driver_earnings.booking_id = confirm_driver_earning.booking_id for update;
  if not found then
    raise exception 'This trip has no pending funds yet.';
  end if;
  if earning.status = 'pending' then
    update public.driver_earnings
    set status = 'available',
        confirmed_at = now(),
        payout_on = friday
    where driver_earnings.booking_id = earning.booking_id
    returning * into earning;
    update public.service_requests
    set details = coalesce(details, '{}'::jsonb) || jsonb_build_object('earningStatus', 'available', 'payoutOn', friday::text)
    where id = earning.booking_id;
    insert into public.account_notices (account_id, channel, subject, body)
    values (
      earning.partner_id,
      'in_app',
      'Your fare is now active',
      'The fare for this completed trip is active on your dashboard. SettlingIN sends available funds every Friday.'
    );
  end if;
  return jsonb_build_object('bookingId', earning.booking_id, 'status', earning.status, 'payoutOn', earning.payout_on, 'amountPence', earning.amount_pence);
end;
$$;

create or replace function public.pay_friday_driver_earnings()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'Europe/London')::date;
  paid_count integer := 0;
begin
  if not public.is_dashboard_admin() then
    raise exception 'Sign in on the Support Team desk to send payouts.';
  end if;
  if extract(isodow from today)::int <> 5 then
    raise exception 'Payouts are sent every Friday.';
  end if;
  update public.driver_earnings
  set status = 'paid',
      paid_at = now()
  where status = 'available'
    and payout_on is not null
    and payout_on <= today;
  get diagnostics paid_count = row_count;
  update public.service_requests as request
  set details = coalesce(request.details, '{}'::jsonb) || jsonb_build_object('earningStatus', 'paid')
  from public.driver_earnings as earning
  where request.id = earning.booking_id
    and earning.status = 'paid'
    and earning.paid_at::date = today;
  return jsonb_build_object('paid', paid_count, 'friday', today);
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
    return jsonb_build_object('pendingPence', 0, 'availablePence', 0, 'paidPence', 0, 'nextFriday', friday, 'items', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'pendingPence', coalesce((select sum(amount_pence) from public.driver_earnings where partner_id = uid and status = 'pending'), 0),
    'availablePence', coalesce((select sum(amount_pence) from public.driver_earnings where partner_id = uid and status = 'available'), 0),
    'paidPence', coalesce((select sum(amount_pence) from public.driver_earnings where partner_id = uid and status = 'paid'), 0),
    'nextFriday', friday,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'bookingId', earning.booking_id,
        'amountPence', earning.amount_pence,
        'status', earning.status,
        'payoutOn', earning.payout_on,
        'completedAt', earning.completed_at,
        'summary', coalesce(booking.payload #>> '{flight,airportLabel}', 'Airport pickup')
      ) order by earning.completed_at desc)
      from public.driver_earnings as earning
      left join public.pickup_bookings as booking on booking.id = earning.booking_id
      where earning.partner_id = uid
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.next_payout_friday(date) from public, anon;
revoke all on function public.pickup_request_details(jsonb) from public, anon;
revoke all on function public.driver_complete_trip(text) from public, anon;
revoke all on function public.confirm_driver_earning(text) from public, anon;
revoke all on function public.pay_friday_driver_earnings() from public, anon;
revoke all on function public.list_my_driver_earnings() from public, anon;
grant execute on function public.driver_complete_trip(text) to authenticated;
grant execute on function public.confirm_driver_earning(text) to authenticated;
grant execute on function public.pay_friday_driver_earnings() to authenticated;
grant execute on function public.list_my_driver_earnings() to authenticated;
