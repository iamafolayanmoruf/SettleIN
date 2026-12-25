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
        'title', 'Airport pickup',
        'summary', trim(both ' ·' from concat_ws(' · ', booking.payload #>> '{flight,airportLabel}', booking.payload #>> '{destination,label}')),
        'when', trim(concat_ws(' ', booking.payload #>> '{flight,arrivalDate}', booking.payload #>> '{flight,arrivalTime}')),
        'passenger', trim(concat_ws(' ', booking.payload #>> '{passenger,firstName}', booking.payload #>> '{passenger,lastName}')),
        'phone', case when booking.payload #>> '{driver,partnerId}' = uid::text then booking.payload #>> '{passenger,phone}' else '' end,
        'status', booking.payload->>'status',
        'mine', booking.payload #>> '{driver,partnerId}' = uid::text,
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
      where booking.payload->>'status' = 'pending_driver'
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
