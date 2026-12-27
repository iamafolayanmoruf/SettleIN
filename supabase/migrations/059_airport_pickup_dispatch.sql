alter table public.profiles
  add column if not exists partner_online boolean not null default false;

alter table public.profiles
  add column if not exists partner_sms boolean not null default false;

create table if not exists public.pickup_settings (
  id text primary key,
  assignment_minutes integer not null default 30,
  updated_at timestamptz not null default now()
);

insert into public.pickup_settings (id, assignment_minutes)
values ('default', 30)
on conflict (id) do nothing;

create table if not exists public.pickup_assignment_audit (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null,
  reference text not null default '',
  driver_name text not null default '',
  admin_email text not null default '',
  action text not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);

alter table public.pickup_assignment_audit enable row level security;

drop policy if exists "Admins read pickup assignment audit" on public.pickup_assignment_audit;
create policy "Admins read pickup assignment audit" on public.pickup_assignment_audit
  for select to authenticated
  using (public.is_dashboard_admin());

create or replace function public.pickup_assignment_minutes()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select greatest(5, least(240, coalesce((select assignment_minutes from public.pickup_settings where id = 'default'), 30)));
$$;

create or replace function public.log_pickup_assignment(
  booking_id text,
  reference text,
  driver_name text,
  admin_email text,
  action text,
  reason text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.pickup_assignment_audit (booking_id, reference, driver_name, admin_email, action, reason)
  values (
    left(coalesce(booking_id, ''), 80),
    left(coalesce(reference, ''), 40),
    left(coalesce(driver_name, ''), 120),
    left(coalesce(admin_email, ''), 160),
    left(coalesce(action, ''), 40),
    left(coalesce(reason, ''), 400)
  );
end;
$$;

create or replace function public.expire_pickup_assignments()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  expired integer := 0;
  booking public.pickup_bookings%rowtype;
  stamp text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  for booking in
    select * from public.pickup_bookings
    where payload->>'status' = 'assignment_pending'
      and coalesce(payload #>> '{assignment,expiresAt}', '') <> ''
      and (payload #>> '{assignment,expiresAt}') < stamp
    for update
  loop
    update public.pickup_bookings
    set payload = booking.payload
      || jsonb_build_object('status', 'pending_driver', 'driver', null, 'assignment', null)
    where id = booking.id;
    perform public.log_pickup_assignment(
      booking.id,
      coalesce(booking.payload->>'reference', ''),
      coalesce(booking.payload #>> '{assignment,name}', ''),
      coalesce(booking.payload #>> '{assignment,adminEmail}', ''),
      'Expired',
      'The driver did not respond before the assignment deadline.'
    );
    perform public.notify_admins(
      'pickup',
      'Driver assignment expired',
      coalesce(booking.payload->>'reference', booking.id),
      '/admin/pickups',
      booking.id
    );
    expired := expired + 1;
  end loop;
  return expired;
end;
$$;

create or replace function public.driver_is_available()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  online boolean := false;
  busy boolean := false;
begin
  if uid is null or public.driver_snapshot() is null then
    return false;
  end if;
  select coalesce(partner_online, false) into online from public.profiles where id = uid;
  if not coalesce(online, false) then
    return false;
  end if;
  select exists (
    select 1 from public.pickup_bookings as booking
    where booking.payload #>> '{driver,partnerId}' = uid::text
      and booking.payload->>'status' in ('en_route', 'picked_up')
  ) into busy;
  return not coalesce(busy, false);
end;
$$;

create or replace function public.set_partner_online(is_online boolean, sms_enabled boolean default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in as a driver partner.';
  end if;
  update public.profiles
  set partner_online = coalesce(is_online, false),
      partner_sms = coalesce(sms_enabled, partner_sms)
  where id = auth.uid();
  return coalesce(is_online, false);
end;
$$;

create or replace function public.list_driver_jobs()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  driver jsonb := public.driver_snapshot();
  available boolean := public.driver_is_available();
begin
  if driver is null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(job order by job->>'when')
    from (
      select jsonb_build_object(
        'id', booking.id,
        'kind', 'pickup',
        'title', case
          when booking.payload->>'status' = 'assignment_pending' then 'Airport pickup assignment'
          else 'New Airport Pickup Available'
        end,
        'summary', case
          when booking.payload #>> '{driver,partnerId}' = uid::text then trim(both ' ·' from concat_ws(' · ', booking.payload #>> '{flight,airportLabel}', booking.payload #>> '{destination,label}'))
          else trim(both ' ·' from concat_ws(' · ', booking.payload #>> '{flight,airportLabel}', coalesce(nullif(booking.payload #>> '{destination,city}', ''), 'Destination city')))
        end,
        'when', trim(concat_ws(' ', booking.payload #>> '{flight,arrivalDate}', booking.payload #>> '{flight,arrivalTime}')),
        'passenger', case when booking.payload #>> '{driver,partnerId}' = uid::text then trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}')) else '' end,
        'phone', case when booking.payload #>> '{driver,partnerId}' = uid::text then booking.payload #>> '{passenger,phone}' else '' end,
        'status', booking.payload->>'status',
        'mine', booking.payload #>> '{driver,partnerId}' = uid::text or booking.payload #>> '{assignment,partnerId}' = uid::text,
        'assignmentPending', booking.payload->>'status' = 'assignment_pending' and booking.payload #>> '{assignment,partnerId}' = uid::text,
        'reference', coalesce(booking.payload->>'reference', ''),
        'airport', coalesce(booking.payload #>> '{flight,airportLabel}', ''),
        'city', coalesce(booking.payload #>> '{destination,city}', ''),
        'arrivalDate', coalesce(booking.payload #>> '{flight,arrivalDate}', ''),
        'arrivalTime', coalesce(booking.payload #>> '{flight,arrivalTime}', ''),
        'vehicle', coalesce(booking.payload->>'vehicleName', ''),
        'miles', coalesce(booking.payload #>> '{quote,miles}', ''),
        'farePence', coalesce(booking.payload->>'totalPence', ''),
        'airline', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{flight,airline}', '') else '' end,
        'flightNumber', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{flight,flightNumber}', '') else '' end,
        'country', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{flight,departureCountry}', '') else '' end,
        'address', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{destination,address}', '') else '' end,
        'passengers', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{flight,passengers}', '') else '' end,
        'luggage', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{flight,largeBags}', '') else '' end,
        'expiresAt', coalesce(booking.payload #>> '{assignment,expiresAt}', ''),
        'pickup', case when booking.payload #>> '{driver,partnerId}' = uid::text then jsonb_build_object(
          'label', coalesce(nullif(booking.payload #>> '{quote,origin,label}', ''), nullif(booking.payload #>> '{flight,airportLabel}', ''), 'Airport pickup'),
          'lat', nullif(booking.payload #>> '{quote,origin,lat}', '')::double precision,
          'lng', nullif(booking.payload #>> '{quote,origin,lng}', '')::double precision
        ) else null end,
        'dropoff', case when booking.payload #>> '{driver,partnerId}' = uid::text then jsonb_build_object(
          'label', coalesce(nullif(booking.payload #>> '{destination,label}', ''), nullif(booking.payload #>> '{destination,address}', ''), 'Drop-off'),
          'address', coalesce(nullif(booking.payload #>> '{destination,address}', ''), booking.payload #>> '{destination,label}', ''),
          'lat', nullif(booking.payload #>> '{destination,lat}', '')::double precision,
          'lng', nullif(booking.payload #>> '{destination,lng}', '')::double precision
        ) else null end
      ) as job
      from public.pickup_bookings as booking
      where (
          available
          and booking.payload->>'status' = 'pending_driver'
          and not coalesce(booking.payload->'ignoredDriverIds', '[]'::jsonb) ? uid::text
        )
        or (
          booking.payload->>'status' = 'assignment_pending'
          and booking.payload #>> '{assignment,partnerId}' = uid::text
        )
        or booking.payload #>> '{driver,partnerId}' = uid::text
      union all
      select jsonb_build_object(
        'id', request.id,
        'kind', 'driving',
        'title', coalesce(nullif(request.title, ''), 'Driving request'),
        'summary', request.summary,
        'when', coalesce(request.details->>'date', ''),
        'passenger', coalesce(nullif(request.full_name, ''), request.email),
        'phone', case when request.details->>'driverId' = uid::text then coalesce(request.details->>'phone', '') else '' end,
        'status', request.status,
        'mine', request.details->>'driverId' = uid::text
      )
      from public.service_requests as request
      where request.kind = 'driving'
        and request.status not in ('closed', 'completed', 'cancelled')
        and (coalesce(request.details->>'driverId', '') = '' or request.details->>'driverId' = uid::text)
      union all
      select jsonb_build_object(
        'id', request.id,
        'kind', 'removals',
        'title', 'Removals and relocation',
        'summary', trim(both ' ·' from concat_ws(' · ',
          nullif(request.details->>'from', ''),
          nullif(request.details->>'to', ''),
          case when coalesce(request.details->>'luggage', '') = '' then null else request.details->>'luggage' || ' luggage' end
        )),
        'when', coalesce(request.details->>'date', ''),
        'passenger', coalesce(nullif(request.details->>'memberName', ''), nullif(request.full_name, ''), request.email),
        'phone', coalesce(request.details->>'memberPhone', ''),
        'email', request.email,
        'status', request.status,
        'mine', true
      )
      from public.service_requests as request
      where request.kind = 'removals'
        and request.status = 'paid'
        and request.details->>'driverId' = uid::text
    ) as jobs
  ), '[]'::jsonb);
end;
$$;

create or replace function public.accept_driver_job(job_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  driver jsonb := public.driver_snapshot();
  booking public.pickup_bookings%rowtype;
  request public.service_requests%rowtype;
  current_driver text;
  assigned_driver text;
  person text;
  next_payload jsonb;
begin
  if driver is null then
    raise exception 'Only an approved driver partner can accept a request.';
  end if;
  if coalesce(job_id, '') = '' then
    raise exception 'Choose a request.';
  end if;
  perform public.expire_pickup_assignments();
  select * into booking from public.pickup_bookings where id = job_id for update;
  if found then
    current_driver := booking.payload #>> '{driver,partnerId}';
    assigned_driver := booking.payload #>> '{assignment,partnerId}';
    if current_driver = uid::text and booking.payload->>'status' in ('driver_assigned', 'preparing', 'en_route', 'picked_up', 'completed') then
      return driver || jsonb_build_object('jobId', booking.id, 'kind', 'pickup');
    end if;
    if booking.payload->>'status' = 'assignment_pending' then
      if assigned_driver is distinct from uid::text then
        raise exception 'This booking has already been accepted by another driver.';
      end if;
    elsif booking.payload->>'status' is distinct from 'pending_driver' then
      raise exception 'This booking has already been accepted by another driver.';
    elsif not public.driver_is_available() then
      raise exception 'Go online and finish any active trip before accepting a new airport pickup.';
    end if;
    next_payload := booking.payload
      || jsonb_build_object('status', 'driver_assigned', 'driver', driver, 'assignment', null);
    update public.pickup_bookings set payload = next_payload where id = booking.id;
    update public.service_requests
    set status = 'driver_assigned',
        assignee = driver->>'name',
        details = details || jsonb_build_object(
          'driverId', driver->>'partnerId',
          'driverName', driver->>'name',
          'driverPhone', driver->>'phone',
          'driverColour', driver->>'colour',
          'driverPlate', driver->>'registration',
          'driverPhoto', driver->>'photoPath',
          'driverCar', driver->>'carPhotoPath',
          'driverModel', driver->>'model',
          'driverPhotoUrl', driver->>'photoUrl'
        )
    where id = booking.id;
    select * into request from public.service_requests where id = booking.id;
    if not found then
      insert into public.service_requests (id, email, full_name, kind, title, summary, status, assignee)
      values (
        booking.id,
        lower(coalesce(booking.payload #>> '{passenger,email}', '')),
        trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}')),
        'pickup',
        'Airport pickup',
        trim(both ' ·' from concat_ws(' · ', booking.payload #>> '{flight,airportLabel}', booking.payload #>> '{destination,label}')),
        'driver_assigned',
        driver->>'name'
      )
      returning * into request;
    end if;
    person := driver->>'name';
    insert into public.request_messages (request_id, author_role, author_name, body)
    select booking.id, 'admin', left(person, 120), 'Your airport pickup driver has been assigned.'
    where request.id is not null
      and not exists (
        select 1 from public.request_messages
        where request_id = booking.id and body = 'Your airport pickup driver has been assigned.'
      );
    if request.user_id is not null then
      insert into public.account_notices (account_id, channel, subject, body)
      values (
        request.user_id,
        'in_app',
        'Your airport pickup driver has been assigned.',
        'Great news! Your Airport Pickup driver has been assigned. Tap here to view your driver''s details and booking information.'
      );
    end if;
    perform public.log_pickup_assignment(
      booking.id,
      coalesce(booking.payload->>'reference', ''),
      person,
      '',
      'Accepted',
      case when booking.payload->>'status' = 'assignment_pending' then 'Driver accepted an admin assignment.' else 'Driver accepted the open booking.' end
    );
    return driver || jsonb_build_object('jobId', booking.id, 'kind', 'pickup');
  end if;

  select * into request from public.service_requests where id = job_id and kind = 'driving' for update;
  if not found then
    raise exception 'That request is no longer available.';
  end if;
  if request.status in ('closed', 'completed', 'cancelled') then
    raise exception 'That request has already ended.';
  end if;
  current_driver := request.details->>'driverId';
  if coalesce(current_driver, '') <> '' and current_driver is distinct from uid::text then
    raise exception 'Another driver has already accepted this request.';
  end if;
  if coalesce(current_driver, '') = '' then
    person := driver->>'name';
    update public.service_requests
    set status = 'driver_assigned',
        assignee = person,
        details = details || jsonb_build_object(
          'driverId', driver->>'partnerId',
          'driverName', person,
          'driverPhone', driver->>'phone',
          'driverColour', driver->>'colour',
          'driverPlate', driver->>'registration',
          'driverPhoto', driver->>'photoPath',
          'driverCar', driver->>'carPhotoPath',
          'driverModel', driver->>'model',
          'driverPhotoUrl', driver->>'photoUrl'
        )
    where id = request.id;
    insert into public.request_messages (request_id, author_role, author_name, body)
    values (request.id, 'admin', left(person, 120), person || ' accepted your driving request.');
    if request.user_id is not null then
      insert into public.account_notices (account_id, channel, subject, body)
      values (
        request.user_id,
        'in_app',
        person || ' accepted your request',
        person || ' accepted your driving request. Open the request to see their photo, car, number plate, and to call or chat.'
      );
    end if;
  end if;
  return driver || jsonb_build_object('jobId', request.id, 'kind', 'driving');
end;
$$;

create or replace function public.ignore_pickup_job(job_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  booking public.pickup_bookings%rowtype;
  ignored jsonb;
begin
  if public.driver_snapshot() is null then
    raise exception 'Only an approved driver partner can ignore a request.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found or booking.payload->>'status' is distinct from 'pending_driver' then
    return;
  end if;
  ignored := coalesce(booking.payload->'ignoredDriverIds', '[]'::jsonb);
  if not ignored ? uid::text then
    ignored := ignored || to_jsonb(uid::text);
  end if;
  update public.pickup_bookings
  set payload = jsonb_set(booking.payload, '{ignoredDriverIds}', ignored)
  where id = booking.id;
end;
$$;

create or replace function public.decline_pickup_assignment(job_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  booking public.pickup_bookings%rowtype;
begin
  if public.driver_snapshot() is null then
    raise exception 'Only an approved driver partner can decline an assignment.';
  end if;
  perform public.expire_pickup_assignments();
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That booking could not be found.';
  end if;
  if booking.payload->>'status' is distinct from 'assignment_pending' or booking.payload #>> '{assignment,partnerId}' is distinct from uid::text then
    raise exception 'This assignment is no longer waiting for you.';
  end if;
  update public.pickup_bookings
  set payload = booking.payload || jsonb_build_object('status', 'pending_driver', 'driver', null, 'assignment', null)
  where id = booking.id;
  perform public.log_pickup_assignment(booking.id, coalesce(booking.payload->>'reference', ''), coalesce(booking.payload #>> '{assignment,name}', ''), '', 'Declined', 'Driver declined the assignment.');
  perform public.notify_admins('pickup', 'Driver declined an assignment', coalesce(booking.payload->>'reference', booking.id), '/admin/pickups', booking.id);
  return booking.payload || jsonb_build_object('status', 'pending_driver', 'driver', null, 'assignment', null);
end;
$$;

create or replace function public.cancel_pickup_assignment(job_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  booking public.pickup_bookings%rowtype;
  rider uuid;
begin
  if public.driver_snapshot() is null then
    raise exception 'Only an approved driver partner can cancel an assignment.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That booking could not be found.';
  end if;
  if booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  if booking.payload->>'status' not in ('driver_assigned', 'preparing') then
    raise exception 'This booking can only be cancelled before the trip starts.';
  end if;
  update public.pickup_bookings
  set payload = booking.payload || jsonb_build_object('status', 'pending_driver', 'driver', null, 'assignment', null)
  where id = booking.id;
  update public.service_requests
  set status = 'pending_driver', assignee = '', details = details - 'driverId' - 'driverName'
  where id = booking.id;
  select user_id into rider from public.service_requests where id = booking.id;
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body)
    values (
      rider,
      'in_app',
      'Your airport pickup is being reassigned.',
      'Your airport pickup is being reassigned. Our team is arranging another driver for your booking. Your pickup remains confirmed, and we will notify you as soon as your new driver is assigned.'
    );
  end if;
  perform public.log_pickup_assignment(booking.id, coalesce(booking.payload->>'reference', ''), coalesce(booking.payload #>> '{driver,name}', ''), '', 'Cancelled', 'Driver cancelled after accepting.');
  perform public.notify_admins('pickup', 'Driver cancelled an accepted pickup', coalesce(booking.payload->>'reference', booking.id), '/admin/pickups', booking.id);
  return booking.payload || jsonb_build_object('status', 'pending_driver');
end;
$$;

create or replace function public.driver_prepare_pickup(job_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  booking public.pickup_bookings%rowtype;
  rider uuid;
  next_payload jsonb;
begin
  if public.driver_snapshot() is null then
    raise exception 'Only an approved driver partner can update this pickup.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found or booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  if booking.payload->>'status' is distinct from 'driver_assigned' then
    raise exception 'Preparation can start after the booking is assigned.';
  end if;
  next_payload := booking.payload || jsonb_build_object('status', 'preparing');
  perform public.sync_pickup_ride(booking.id, next_payload, 'preparing');
  select user_id into rider from public.service_requests where id = booking.id;
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body)
    values (rider, 'in_app', 'Driver Preparing for Pickup', 'Your driver is preparing for your airport pickup.');
  end if;
  return next_payload;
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
  if booking.payload->>'status' not in ('driver_assigned', 'preparing') then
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
    values (rider, 'in_app', 'Trip Started', 'Your driver has started the airport pickup.');
  end if;
  perform public.notify_admins('pickup', 'Trip started for ' || coalesce(nullif(label, ''), 'a passenger'), place, '/admin/live-trips', booking.id);
  return next_payload;
end;
$$;

revoke all on function public.pickup_assignment_minutes() from public, anon;
revoke all on function public.log_pickup_assignment(text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.expire_pickup_assignments() from public, anon;
revoke all on function public.driver_is_available() from public, anon;
revoke all on function public.set_partner_online(boolean, boolean) from public, anon;
revoke all on function public.ignore_pickup_job(text) from public, anon;
revoke all on function public.decline_pickup_assignment(text) from public, anon;
revoke all on function public.cancel_pickup_assignment(text) from public, anon;
revoke all on function public.driver_prepare_pickup(text) from public, anon;
grant execute on function public.expire_pickup_assignments() to authenticated, service_role;
grant execute on function public.set_partner_online(boolean, boolean) to authenticated;
grant execute on function public.ignore_pickup_job(text) to authenticated;
grant execute on function public.decline_pickup_assignment(text) to authenticated;
grant execute on function public.cancel_pickup_assignment(text) to authenticated;
grant execute on function public.driver_prepare_pickup(text) to authenticated;
grant execute on function public.list_driver_jobs() to authenticated;
grant execute on function public.accept_driver_job(text) to authenticated;
grant execute on function public.driver_start_trip(text) to authenticated;
grant select on public.pickup_assignment_audit to authenticated;
grant select, insert, update on public.pickup_settings to service_role;
grant select, insert on public.pickup_assignment_audit to service_role;
