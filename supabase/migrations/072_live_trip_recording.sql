alter table public.pickup_trip_locations
  add column if not exists heading double precision;

alter table public.pickup_trip_locations
  alter column retain_until set default 'infinity';

update public.pickup_trip_locations
set retain_until = 'infinity'
where retain_until < 'infinity';

drop function if exists public.record_trip_location(text, double precision, double precision, double precision, double precision);

create or replace function public.record_trip_location(
  job_id text,
  lat double precision,
  lng double precision,
  spd double precision,
  acc double precision,
  hdg double precision default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  booking public.pickup_bookings%rowtype;
  last_point timestamptz;
  pickup_lat double precision;
  pickup_lng double precision;
  miles double precision;
begin
  if uid is null then
    raise exception 'Sign in as the assigned driver.';
  end if;
  if lat is null or lng is null or lat < -90 or lat > 90 or lng < -180 or lng > 180 then
    raise exception 'That location could not be saved.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  if booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  if booking.payload->>'status' is distinct from 'en_route' or coalesce(booking.payload->>'trackingActive', '') is distinct from 'true' then
    raise exception 'Location is recorded only while the trip is active.';
  end if;

  select max(recorded_at) into last_point
  from public.pickup_trip_locations
  where booking_id = job_id;

  if last_point is null or last_point <= now() - interval '55 seconds' then
    insert into public.pickup_trip_locations (booking_id, driver_id, latitude, longitude, speed, accuracy, heading, retain_until)
    values (job_id, uid, lat, lng, spd, acc, hdg, 'infinity');
  end if;

  pickup_lat := nullif(booking.payload #>> '{quote,origin,lat}', '')::double precision;
  pickup_lng := nullif(booking.payload #>> '{quote,origin,lng}', '')::double precision;
  if pickup_lat is not null and pickup_lng is not null and coalesce(booking.payload->>'pickedUpAt', '') = '' then
    miles := 3958.8 * 2 * asin(sqrt(
      power(sin(radians(pickup_lat - lat) / 2), 2)
      + cos(radians(lat)) * cos(radians(pickup_lat)) * power(sin(radians(pickup_lng - lng) / 2), 2)
    ));
    if miles <= 0.25 then
      booking.payload := booking.payload || jsonb_build_object(
        'pickedUpAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      );
    end if;
  end if;

  update public.pickup_bookings
  set payload = booking.payload || jsonb_build_object(
    'lastLocationAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'lastLatitude', lat,
    'lastLongitude', lng,
    'lastSpeed', spd,
    'lastHeading', hdg,
    'startLatitude', coalesce(nullif(booking.payload->>'startLatitude', '')::double precision, lat),
    'startLongitude', coalesce(nullif(booking.payload->>'startLongitude', '')::double precision, lng)
  )
  where id = job_id;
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
  active boolean;
begin
  select * into booking from public.pickup_bookings where id = job_id;
  if not found then
    return null;
  end if;
  active := booking.payload->>'status' = 'en_route' and coalesce(booking.payload->>'trackingActive', '') = 'true';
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
    'lastLatitude', case when active then booking.payload->>'lastLatitude' else null end,
    'lastLongitude', case when active then booking.payload->>'lastLongitude' else null end,
    'lastSpeed', case when active then booking.payload->>'lastSpeed' else null end,
    'lastHeading', case when active then booking.payload->>'lastHeading' else null end,
    'passengerLocation', booking.payload -> 'passengerLocation',
    'trackingActive', active
  );
end;
$$;

revoke all on function public.record_trip_location(text, double precision, double precision, double precision, double precision, double precision) from public, anon;
grant execute on function public.record_trip_location(text, double precision, double precision, double precision, double precision, double precision) to authenticated;
revoke all on function public.pickup_live_booking(text) from public;
grant execute on function public.pickup_live_booking(text) to anon, authenticated;
