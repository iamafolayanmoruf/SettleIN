alter table public.profiles
  add column if not exists member_verified boolean not null default false,
  add column if not exists member_verified_at timestamptz,
  add column if not exists member_verified_by text not null default '';

create or replace function public.protect_member_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sql_admin boolean := session_user in ('postgres', 'supabase_admin')
    and coalesce(nullif(current_setting('role', true), ''), 'none') in ('none', 'postgres', 'supabase_admin');
begin
  if tg_op = 'INSERT' then
    if new.member_verified or new.member_verified_at is not null or coalesce(new.member_verified_by, '') <> '' then
      if not sql_admin and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and not public.is_dashboard_admin() then
        new.member_verified := false;
        new.member_verified_at := null;
        new.member_verified_by := '';
      end if;
    end if;
    return new;
  end if;

  if new.member_verified is distinct from old.member_verified
     or new.member_verified_at is distinct from old.member_verified_at
     or new.member_verified_by is distinct from old.member_verified_by then
    if sql_admin or coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.is_dashboard_admin() then
      return new;
    end if;
    raise exception 'Only an administrator can change the verification badge.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_member_verified on public.profiles;
create trigger protect_member_verified
before insert or update on public.profiles
for each row execute function public.protect_member_verified();

revoke all on function public.protect_member_verified() from public, anon, authenticated;

create table if not exists public.pickup_trip_review_skips (
  booking_id text primary key references public.pickup_bookings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.pickup_trip_review_skips enable row level security;
revoke all on public.pickup_trip_review_skips from anon, authenticated;
grant select, insert on public.pickup_trip_review_skips to authenticated;
grant select, insert, update, delete on public.pickup_trip_review_skips to service_role;

drop policy if exists "Members read own review skip" on public.pickup_trip_review_skips;
create policy "Members read own review skip" on public.pickup_trip_review_skips
  for select to authenticated
  using (auth.uid() = user_id or public.is_dashboard_admin());

drop policy if exists "Members skip own review" on public.pickup_trip_review_skips;
create policy "Members skip own review" on public.pickup_trip_review_skips
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Drivers read reviews about them" on public.pickup_trip_reviews;
create policy "Drivers read reviews about them" on public.pickup_trip_reviews
  for select to authenticated
  using (auth.uid() = driver_id);

create or replace function public.partner_trip_reviews()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(item order by item->>'reviewedAt' desc)
    from (
      select jsonb_build_object(
        'bookingId', review.booking_id,
        'reference', coalesce(booking.payload->>'reference', review.booking_id),
        'customerName', trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}')),
        'rating', review.rating,
        'comment', review.comment,
        'reviewedAt', review.created_at
      ) as item
      from public.pickup_trip_reviews as review
      left join public.pickup_bookings as booking on booking.id = review.booking_id
      where review.driver_id = uid
    ) as reviews
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.partner_trip_reviews() from public, anon;
grant execute on function public.partner_trip_reviews() to authenticated;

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
          when booking.payload #>> '{driver,partnerId}' = uid::text then 'Airport pickup'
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
        'assignedByAdmin', coalesce(booking.payload #>> '{assignment,assignedBy}', '') = 'admin',
        'reference', coalesce(booking.payload->>'reference', ''),
        'airport', coalesce(booking.payload #>> '{flight,airportLabel}', ''),
        'city', coalesce(booking.payload #>> '{destination,city}', ''),
        'arrivalDate', coalesce(booking.payload #>> '{flight,arrivalDate}', ''),
        'arrivalTime', coalesce(booking.payload #>> '{flight,arrivalTime}', ''),
        'vehicle', coalesce(booking.payload->>'vehicleName', ''),
        'miles', coalesce(booking.payload #>> '{quote,miles}', ''),
        'farePence', coalesce(booking.payload->>'totalPence', ''),
        'paymentStatus', case when coalesce(booking.payload->>'paidAt', '') <> '' then 'Paid' else 'Unpaid' end,
        'airline', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{flight,airline}', '') else '' end,
        'flightNumber', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{flight,flightNumber}', '') else '' end,
        'country', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{flight,departureCountry}', '') else '' end,
        'address', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{destination,address}', '') else '' end,
        'postcode', case when booking.payload #>> '{driver,partnerId}' = uid::text then coalesce(booking.payload #>> '{destination,postcode}', '') else '' end,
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

revoke all on function public.list_driver_jobs() from public, anon;
grant execute on function public.list_driver_jobs() to authenticated;
