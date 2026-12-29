create or replace function public.admin_can_read_trips(token text default '')
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_trip_administrator() or public.admin_token_matches(token);
$$;

create or replace function public.admin_pickup_trip_rows(token text default '')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.admin_can_read_trips(token) then
    raise exception 'Only an administrator can view trip tracking.';
  end if;
  return coalesce((
    select jsonb_agg(booking.payload order by booking.created_at desc)
    from public.pickup_bookings as booking
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_pickup_trip_points(job_id text, token text default '')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.admin_can_read_trips(token) then
    raise exception 'Only an administrator can view trip tracking.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'latitude', point.latitude,
      'longitude', point.longitude,
      'speed', point.speed,
      'heading', point.heading,
      'accuracy', point.accuracy,
      'recorded_at', point.recorded_at
    ) order by point.recorded_at)
    from public.pickup_trip_locations as point
    where point.booking_id = job_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_can_read_trips(text) from public;
revoke all on function public.admin_pickup_trip_rows(text) from public;
revoke all on function public.admin_pickup_trip_points(text, text) from public;
grant execute on function public.admin_can_read_trips(text) to anon, authenticated;
grant execute on function public.admin_pickup_trip_rows(text) to anon, authenticated;
grant execute on function public.admin_pickup_trip_points(text, text) to anon, authenticated;
