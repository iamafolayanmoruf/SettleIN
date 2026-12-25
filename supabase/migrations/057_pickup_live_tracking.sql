create or replace function public.is_trip_administrator()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users as account
    where account.id = auth.uid()
      and account.email_confirmed_at is not null
      and (
        lower(account.email) = 'insettle7@gmail.com'
        or exists (
          select 1
          from public.admin_staff as staff
          where lower(staff.email) = lower(account.email)
            and staff.status = 'active'
            and staff.role = 'super'
        )
      )
  );
$$;

create table if not exists public.pickup_trip_locations (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null references public.pickup_bookings (id) on delete cascade,
  driver_id uuid not null references public.profiles (id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  speed double precision,
  accuracy double precision,
  recorded_at timestamptz not null default now(),
  retain_until timestamptz not null default (now() + interval '90 days')
);

create index if not exists pickup_trip_locations_booking_idx on public.pickup_trip_locations (booking_id, recorded_at desc);

create table if not exists public.pickup_trip_reviews (
  booking_id text primary key references public.pickup_bookings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  driver_id uuid references public.profiles (id) on delete set null,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  tip_pence integer not null default 0,
  tip_status text not null default '',
  created_at timestamptz not null default now()
);

alter table public.pickup_trip_locations enable row level security;
alter table public.pickup_trip_reviews enable row level security;

revoke all on public.pickup_trip_locations from anon, authenticated;
revoke all on public.pickup_trip_reviews from anon, authenticated;
grant select on public.pickup_trip_locations to authenticated;
grant select, insert on public.pickup_trip_reviews to authenticated;
grant select, insert, update, delete on public.pickup_trip_locations to service_role;
grant select, insert, update, delete on public.pickup_trip_reviews to service_role;

drop policy if exists "Administrators read trip locations" on public.pickup_trip_locations;
create policy "Administrators read trip locations" on public.pickup_trip_locations
  for select to authenticated
  using (public.is_trip_administrator());

drop policy if exists "Members read own trip review" on public.pickup_trip_reviews;
create policy "Members read own trip review" on public.pickup_trip_reviews
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Members insert own trip review" on public.pickup_trip_reviews;
create policy "Members insert own trip review" on public.pickup_trip_reviews
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Members update own trip review" on public.pickup_trip_reviews;
create policy "Members update own trip review" on public.pickup_trip_reviews
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant update on public.pickup_trip_reviews to authenticated;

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
  set payload = payload || jsonb_build_object('lastLocationAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  where id = job_id;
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
  stamp text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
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
  next_payload := booking.payload || jsonb_build_object(
    'status', 'en_route',
    'rideStartedAt', stamp,
    'trackingActive', true,
    'lastLocationAt', stamp
  );
  perform public.sync_pickup_ride(booking.id, next_payload, 'en_route');
  select user_id into rider from public.service_requests where id = booking.id;
  label := trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}'));
  place := coalesce(booking.payload #>> '{flight,airportLabel}', 'Airport pickup');
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body)
    values (rider, 'in_app', 'Your ride has started', 'Your driver has started the airport pickup.');
  end if;
  perform public.notify_admins('pickup', 'Trip started for ' || coalesce(nullif(label, ''), 'a passenger'), place, '/admin/live-trips', booking.id);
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
  stamp text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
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
    raise exception 'Start the trip before completing it.';
  end if;
  next_payload := booking.payload || jsonb_build_object(
    'status', 'completed',
    'driverCompletedAt', stamp,
    'tripCompletedAt', stamp,
    'trackingActive', false
  );
  perform public.sync_pickup_ride(booking.id, next_payload, 'completed');
  select user_id into rider from public.service_requests where id = booking.id;
  label := trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}'));
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body)
    values (rider, 'in_app', 'Your airport pickup is complete', 'Your journey has been completed. Open the booking to rate your driver.');
  end if;
  perform public.notify_admins('pickup', 'Trip completed for ' || coalesce(nullif(label, ''), 'a passenger'), 'Tracking stopped', '/admin/live-trips', booking.id);
  return jsonb_build_object('bookingId', booking.id, 'status', 'completed');
end;
$$;

create or replace function public.admin_close_pickup_trip(job_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  booking public.pickup_bookings%rowtype;
  next_payload jsonb;
  rider uuid;
  stamp text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if not public.is_trip_administrator() then
    raise exception 'Only an administrator can close this trip.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  if booking.payload->>'status' is distinct from 'en_route' then
    raise exception 'Only a live trip can be closed.';
  end if;
  next_payload := booking.payload || jsonb_build_object(
    'status', 'completed',
    'driverCompletedAt', coalesce(nullif(booking.payload->>'driverCompletedAt', ''), stamp),
    'tripCompletedAt', stamp,
    'trackingActive', false,
    'closedByAdmin', true
  );
  perform public.sync_pickup_ride(booking.id, next_payload, 'completed');
  select user_id into rider from public.service_requests where id = booking.id;
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body)
    values (rider, 'in_app', 'Your airport pickup is complete', 'Your journey has been completed. Open the booking to rate your driver.');
  end if;
  return next_payload;
end;
$$;

revoke all on function public.is_trip_administrator() from public, anon;
revoke all on function public.record_trip_location(text, double precision, double precision, double precision, double precision) from public, anon;
revoke all on function public.admin_close_pickup_trip(text) from public, anon;
grant execute on function public.is_trip_administrator() to authenticated;
grant execute on function public.record_trip_location(text, double precision, double precision, double precision, double precision) to authenticated;
grant execute on function public.admin_close_pickup_trip(text) to authenticated;
grant execute on function public.driver_start_trip(text) to authenticated;
grant execute on function public.driver_complete_trip(text) to authenticated;
