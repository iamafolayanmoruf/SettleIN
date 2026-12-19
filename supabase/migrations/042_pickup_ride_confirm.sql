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
    end,
    'rideStatus', payload->>'status',
    'rideStartedAt', nullif(payload->>'rideStartedAt', ''),
    'driverCompletedAt', nullif(payload->>'driverCompletedAt', ''),
    'memberConfirmedAt', nullif(payload->>'memberConfirmedAt', '')
  ));
$$;

create or replace function public.sync_pickup_ride(booking_id text, next_payload jsonb, request_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.pickup_bookings
  set payload = next_payload
  where id = booking_id;
  update public.service_requests
  set status = request_status,
      details = coalesce(details, '{}'::jsonb) || public.pickup_request_details(next_payload),
      closed_at = case when request_status in ('completed', 'cancelled') then coalesce(closed_at, now()) else closed_at end
  where id = booking_id;
end;
$$;

create or replace function public.driver_start_trip(job_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  driver jsonb := public.driver_snapshot();
  booking public.pickup_bookings%rowtype;
  next_payload jsonb;
  rider uuid;
  label text;
  place text;
begin
  if driver is null then
    raise exception 'Only an approved driver partner can start a ride.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  if booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  if booking.payload->>'status' is distinct from 'driver_assigned' then
    raise exception 'This ride can be started after you accept it.';
  end if;
  next_payload := booking.payload || jsonb_build_object('status', 'en_route', 'rideStartedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
  perform public.sync_pickup_ride(booking.id, next_payload, 'en_route');
  select user_id into rider from public.service_requests where id = booking.id;
  label := trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}'));
  place := coalesce(booking.payload #>> '{flight,airportLabel}', 'Airport pickup');
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body)
    values (rider, 'in_app', 'Your ride has started', 'Your driver has started the airport pickup. Open the booking to follow the ride.');
  end if;
  perform public.notify_admins('pickup', 'Ride started for ' || coalesce(nullif(label, ''), 'a passenger'), place || ' · ' || coalesce(booking.payload #>> '{flight,arrivalDate}', ''), '/admin/pickups', booking.id);
  return next_payload;
end;
$$;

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
  next_payload jsonb;
  rider uuid;
  label text;
  place text;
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
  if booking.payload->>'status' is distinct from 'en_route' then
    raise exception 'Start the ride before marking it as completed.';
  end if;
  next_payload := booking.payload || jsonb_build_object('status', 'picked_up', 'driverCompletedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
  perform public.sync_pickup_ride(booking.id, next_payload, 'picked_up');
  select user_id into rider from public.service_requests where id = booking.id;
  label := trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}'));
  place := coalesce(booking.payload #>> '{flight,airportLabel}', 'Airport pickup');
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body)
    values (rider, 'in_app', 'Please confirm your ride', 'Your driver marked this airport pickup as completed. Confirm it in your booking so the Support Team can see both sides.');
  end if;
  perform public.notify_admins('pickup', 'Driver completed a ride for ' || coalesce(nullif(label, ''), 'a passenger'), place || ' · waiting for the member to confirm', '/admin/pickups', booking.id);
  return jsonb_build_object('bookingId', booking.id, 'status', 'picked_up');
end;
$$;

create or replace function public.passenger_confirm_trip(job_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
  booking public.pickup_bookings%rowtype;
  request public.service_requests%rowtype;
  next_payload jsonb;
  amount integer;
  partner uuid;
  label text;
  place text;
begin
  if uid is null then
    raise exception 'Sign in to confirm this ride.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  select * into request from public.service_requests where id = booking.id;
  if request.user_id is distinct from uid and lower(coalesce(booking.payload #>> '{passenger,email}', '')) is distinct from mail then
    raise exception 'Only the member who booked this ride can confirm it.';
  end if;
  if booking.payload->>'status' is distinct from 'picked_up' then
    raise exception 'Confirm the ride after the driver marks it as completed.';
  end if;
  next_payload := booking.payload || jsonb_build_object('status', 'completed', 'memberConfirmedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
  perform public.sync_pickup_ride(booking.id, next_payload, 'completed');
  amount := case when coalesce(booking.payload->>'totalPence', '') ~ '^[0-9]+$' then (booking.payload->>'totalPence')::int else 0 end;
  partner := nullif(booking.payload #>> '{driver,partnerId}', '')::uuid;
  if partner is not null then
    insert into public.driver_earnings (booking_id, partner_id, amount_pence, status)
    values (booking.id, partner, amount, 'pending')
    on conflict (booking_id) do nothing;
    update public.service_requests
    set details = coalesce(details, '{}'::jsonb) || jsonb_build_object('earningStatus', 'pending')
    where id = booking.id;
    insert into public.account_notices (account_id, channel, subject, body)
    values (partner, 'in_app', 'The member confirmed the ride', 'The fare is pending until the Support Team confirms it.');
  end if;
  label := trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}'));
  place := coalesce(booking.payload #>> '{flight,airportLabel}', 'Airport pickup');
  perform public.notify_admins('pickup', 'Member confirmed a ride for ' || coalesce(nullif(label, ''), 'a passenger'), place || ' · driver and member both confirmed', '/admin/pickups', booking.id);
  return next_payload;
end;
$$;

create or replace function public.admin_move_pickup_ride(booking_id text, ride_action text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  booking public.pickup_bookings%rowtype;
  next_payload jsonb;
  amount integer;
  partner uuid;
  stamp text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if not public.is_dashboard_admin() then
    raise exception 'Sign in on the Support Team desk to move this ride.';
  end if;
  select * into booking from public.pickup_bookings where id = booking_id for update;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  if ride_action = 'start' then
    if booking.payload->>'status' is distinct from 'driver_assigned' then
      raise exception 'Start the ride after a driver has accepted it.';
    end if;
    next_payload := booking.payload || jsonb_build_object('status', 'en_route', 'rideStartedAt', stamp);
    perform public.sync_pickup_ride(booking.id, next_payload, 'en_route');
  elsif ride_action = 'driver_complete' then
    if booking.payload->>'status' not in ('driver_assigned', 'en_route') then
      raise exception 'The driver can be marked complete after the ride has been accepted.';
    end if;
    next_payload := booking.payload || jsonb_build_object(
      'status', 'picked_up',
      'rideStartedAt', coalesce(nullif(booking.payload->>'rideStartedAt', ''), stamp),
      'driverCompletedAt', stamp
    );
    perform public.sync_pickup_ride(booking.id, next_payload, 'picked_up');
  elsif ride_action = 'member_confirm' then
    if booking.payload->>'status' is distinct from 'picked_up' then
      raise exception 'Record the member confirmation after the driver has completed the ride.';
    end if;
    next_payload := booking.payload || jsonb_build_object('status', 'completed', 'memberConfirmedAt', stamp);
    perform public.sync_pickup_ride(booking.id, next_payload, 'completed');
    amount := case when coalesce(booking.payload->>'totalPence', '') ~ '^[0-9]+$' then (booking.payload->>'totalPence')::int else 0 end;
    partner := nullif(booking.payload #>> '{driver,partnerId}', '')::uuid;
    if partner is not null then
      insert into public.driver_earnings (booking_id, partner_id, amount_pence, status)
      values (booking.id, partner, amount, 'pending')
      on conflict (booking_id) do nothing;
      update public.service_requests
      set details = coalesce(details, '{}'::jsonb) || jsonb_build_object('earningStatus', 'pending')
      where id = booking.id;
    end if;
  else
    raise exception 'Choose a ride update.';
  end if;
  return next_payload;
end;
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
  ride text := coalesce(payload->>'status', '');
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
  set details = coalesce(details, '{}'::jsonb) || public.pickup_request_details(payload),
      status = case
        when ride in ('en_route', 'picked_up', 'completed', 'driver_assigned', 'pending_driver') then ride
        else status
      end
  where id = booking_id;
  if ride = 'cancelled' then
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

revoke all on function public.sync_pickup_ride(text, jsonb, text) from public, anon, authenticated;
revoke all on function public.driver_start_trip(text) from public, anon;
revoke all on function public.passenger_confirm_trip(text) from public, anon;
revoke all on function public.admin_move_pickup_ride(text, text) from public, anon;
grant execute on function public.driver_start_trip(text) to authenticated;
grant execute on function public.driver_complete_trip(text) to authenticated;
grant execute on function public.passenger_confirm_trip(text) to authenticated;
grant execute on function public.admin_move_pickup_ride(text, text) to authenticated;
