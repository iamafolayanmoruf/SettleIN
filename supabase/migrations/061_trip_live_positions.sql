create or replace function public.record_trip_location(job_id text, lat double precision, lng double precision, spd double precision, acc double precision)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  booking public.pickup_bookings%rowtype;
begin
  if uid is null then
    raise exception 'Sign in as the assigned driver.';
  end if;
  if lat is null or lng is null or lat < -90 or lat > 90 or lng < -180 or lng > 180 then
    raise exception 'That location could not be saved.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  if booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  if booking.payload->>'status' is distinct from 'en_route' or coalesce(booking.payload->>'trackingActive', '') is distinct from 'true' then
    raise exception 'Location is recorded only while the trip is active.';
  end if;
  insert into public.pickup_trip_locations (booking_id, driver_id, latitude, longitude, speed, accuracy)
  values (job_id, uid, lat, lng, spd, acc);
  update public.pickup_bookings
  set payload = payload || jsonb_build_object(
    'lastLocationAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'lastLatitude', lat,
    'lastLongitude', lng
  )
  where id = job_id;
end;
$$;

create or replace function public.record_passenger_location(job_id text, rider_email text, lat double precision, lng double precision)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  booking public.pickup_bookings%rowtype;
  ride_status text;
begin
  if lat is null or lng is null or lat < -90 or lat > 90 or lng < -180 or lng > 180 then
    raise exception 'That location could not be saved.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id;
  if not found then
    raise exception 'That booking could not be found.';
  end if;
  if lower(coalesce(booking.payload #>> '{passenger,email}', '')) is distinct from lower(trim(coalesce(rider_email, ''))) then
    raise exception 'That booking could not be found.';
  end if;
  ride_status := coalesce(booking.payload->>'status', '');
  if ride_status not in ('driver_assigned', 'preparing', 'en_route', 'picked_up') then
    raise exception 'Location sharing is not open for this ride.';
  end if;
  update public.pickup_bookings
  set payload = payload || jsonb_build_object(
    'passengerLocation', jsonb_build_object(
      'lat', lat,
      'lng', lng,
      'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    )
  )
  where id = job_id;
end;
$$;

create or replace function public.trip_passenger_location(job_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  booking public.pickup_bookings%rowtype;
begin
  if uid is null then
    raise exception 'Sign in as the assigned driver.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id;
  if not found or booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  return booking.payload -> 'passengerLocation';
end;
$$;

create or replace function public.pickup_live_booking(job_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  booking public.pickup_bookings%rowtype;
begin
  select * into booking from public.pickup_bookings where id = job_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'status', booking.payload->>'status',
    'driverName', coalesce(booking.payload #>> '{driver,name}', ''),
    'pickupLabel', coalesce(booking.payload #>> '{quote,origin,label}', booking.payload #>> '{flight,airportLabel}', 'Airport pickup'),
    'pickupLat', booking.payload #>> '{quote,origin,lat}',
    'pickupLng', booking.payload #>> '{quote,origin,lng}',
    'dropoffLabel', coalesce(booking.payload #>> '{destination,label}', 'Drop-off'),
    'dropoffAddress', coalesce(booking.payload #>> '{destination,address}', booking.payload #>> '{destination,label}', ''),
    'dropoffLat', booking.payload #>> '{destination,lat}',
    'dropoffLng', booking.payload #>> '{destination,lng}',
    'path', coalesce(booking.payload #> '{quote,path}', '[]'::jsonb),
    'miles', booking.payload #>> '{quote,miles}',
    'minutes', booking.payload #>> '{quote,minutes}',
    'lastLatitude', booking.payload->>'lastLatitude',
    'lastLongitude', booking.payload->>'lastLongitude',
    'passengerLocation', booking.payload -> 'passengerLocation'
  );
end;
$$;

revoke all on function public.pickup_live_booking(text) from public;
grant execute on function public.pickup_live_booking(text) to anon, authenticated;
revoke all on function public.record_passenger_location(text, text, double precision, double precision) from public;
grant execute on function public.record_passenger_location(text, text, double precision, double precision) to anon, authenticated;
revoke all on function public.trip_passenger_location(text) from public, anon;
grant execute on function public.trip_passenger_location(text) to authenticated;
