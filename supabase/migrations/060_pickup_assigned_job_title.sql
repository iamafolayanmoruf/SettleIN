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

revoke all on function public.list_driver_jobs() from public, anon;
grant execute on function public.list_driver_jobs() to authenticated;
