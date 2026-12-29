create table if not exists public.mobile_push_tokens (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references auth.users (id) on delete cascade,
  token text not null,
  platform text not null default '',
  app text not null default 'user',
  updated_at timestamptz not null default now(),
  unique (account_id, token)
);

create table if not exists public.mobile_push_queue (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null,
  title text not null,
  body text not null,
  href text not null default '',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

alter table public.mobile_push_tokens enable row level security;
alter table public.mobile_push_queue enable row level security;

drop policy if exists "Manage own push tokens" on public.mobile_push_tokens;
create policy "Manage own push tokens" on public.mobile_push_tokens
  for all
  to authenticated
  using ((select auth.uid()) = account_id)
  with check ((select auth.uid()) = account_id);

create or replace function public.queue_mobile_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.mobile_push_queue (account_id, title, body, href)
  values (new.account_id, coalesce(nullif(new.subject, ''), 'SettlingIN'), new.body, coalesce(new.href, ''));
  return new;
end;
$$;

drop trigger if exists account_notices_mobile_push on public.account_notices;
create trigger account_notices_mobile_push
  after insert on public.account_notices
  for each row
  execute function public.queue_mobile_push();

create or replace function public.driver_arrive_pickup(job_id text)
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
  stamp text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if driver is null then
    raise exception 'Only an approved driver partner can update a trip.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  if booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  if booking.payload->>'status' is distinct from 'en_route' then
    raise exception 'Start the trip before marking arrival.';
  end if;
  next_payload := booking.payload || jsonb_build_object('arrivedAt', stamp);
  perform public.sync_pickup_ride(booking.id, next_payload, 'en_route');
  select user_id into rider from public.service_requests where id = booking.id;
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body, category, href)
    values (rider, 'in_app', 'Driver arrived', 'Your driver has arrived at the pickup point.', 'Airport pickup', '/airport-pickup/confirmation/' || booking.id);
  end if;
  return next_payload;
end;
$$;

create or replace function public.driver_passenger_picked_up(job_id text)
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
  stamp text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if driver is null then
    raise exception 'Only an approved driver partner can update a trip.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if not found then
    raise exception 'That trip could not be found.';
  end if;
  if booking.payload #>> '{driver,partnerId}' is distinct from uid::text then
    raise exception 'This trip is assigned to another driver.';
  end if;
  if booking.payload->>'status' is distinct from 'en_route' then
    raise exception 'Start the trip before marking the passenger as picked up.';
  end if;
  next_payload := booking.payload || jsonb_build_object('status', 'picked_up', 'pickedUpAt', stamp, 'trackingActive', true);
  perform public.sync_pickup_ride(booking.id, next_payload, 'picked_up');
  select user_id into rider from public.service_requests where id = booking.id;
  if rider is not null then
    insert into public.account_notices (account_id, channel, subject, body, category, href)
    values (rider, 'in_app', 'Passenger picked up', 'Your driver has picked you up. The trip is under way.', 'Airport pickup', '/airport-pickup/confirmation/' || booking.id);
  end if;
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
  if booking.payload->>'status' not in ('en_route', 'picked_up') then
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
    insert into public.account_notices (account_id, channel, subject, body, category, href)
    values (rider, 'in_app', 'Your airport pickup is complete', 'Your journey has been completed. Open the booking to rate your driver.', 'Airport pickup', '/airport-pickup/confirmation/' || booking.id);
  end if;
  perform public.notify_admins('pickup', 'Trip completed for ' || coalesce(nullif(label, ''), 'a passenger'), 'Tracking stopped', '/admin/live-trips', booking.id);
  return jsonb_build_object('bookingId', booking.id, 'status', 'completed');
end;
$$;

revoke all on function public.queue_mobile_push() from public, anon, authenticated;
revoke all on function public.driver_arrive_pickup(text) from public, anon;
revoke all on function public.driver_passenger_picked_up(text) from public, anon;
grant execute on function public.driver_arrive_pickup(text) to authenticated;
grant execute on function public.driver_passenger_picked_up(text) to authenticated;
grant execute on function public.driver_complete_trip(text) to authenticated;
grant select, insert, update, delete on public.mobile_push_tokens to authenticated;
grant select, insert, update on public.mobile_push_queue to service_role;
