create or replace function public.driver_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  profile public.profiles%rowtype;
  application jsonb := '{}'::jsonb;
  category text := '';
  person text;
  phone text;
  photo text;
  car text;
  colour text;
  plate text;
  model text;
begin
  if uid is null then
    return null;
  end if;
  select * into profile from public.profiles where id = uid;
  if profile.id is null or profile.account_type is distinct from 'partner' or profile.verification_status is distinct from 'approved' then
    return null;
  end if;
  select coalesce(partner_applications.category, ''), coalesce(payload, '{}'::jsonb)
    into category, application
  from public.partner_applications where user_id = uid;
  if not found then
    category := '';
    application := '{}'::jsonb;
  end if;
  if profile.partner_role not in ('airport_driver', 'driving_instructor', 'Drivers', 'Driver')
     and category not in ('airport_driver', 'driving_instructor')
     and coalesce(application->>'category', '') not in ('airport_driver', 'driving_instructor') then
    return null;
  end if;
  person := trim(concat_ws(' ', nullif(profile.first_name, ''), nullif(profile.last_name, '')));
  if person = '' then
    person := trim(concat_ws(' ', nullif(application #>> '{personal,firstName}', ''), nullif(application #>> '{personal,lastName}', '')));
  end if;
  phone := coalesce(nullif(profile.phone, ''), nullif(application #>> '{personal,phone}', ''), '');
  photo := coalesce(nullif(application #>> '{identity,selfie,path}', ''), '');
  car := coalesce(nullif(application #>> '{driver,photos,front,path}', ''), '');
  colour := coalesce(nullif(application #>> '{driver,colour}', ''), '');
  plate := coalesce(nullif(application #>> '{driver,plate}', ''), '');
  model := trim(concat_ws(' ', nullif(application #>> '{driver,make}', ''), nullif(application #>> '{driver,model}', '')));
  return jsonb_build_object(
    'partnerId', uid::text,
    'name', coalesce(nullif(person, ''), 'Driver'),
    'phone', phone,
    'photoPath', photo,
    'carPhotoPath', car,
    'photoUrl', case when coalesce(profile.avatar_url, '') like 'http%' then profile.avatar_url else '' end,
    'carPhotoUrl', '',
    'colour', colour,
    'registration', plate,
    'model', coalesce(nullif(model, ''), 'Car'),
    'rating', 5,
    'initials', upper(left(coalesce(nullif(person, ''), 'D'), 1)),
    'etaMinutes', 15
  );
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
        'mine', booking.payload #>> '{driver,partnerId}' = uid::text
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
  person text;
begin
  if driver is null then
    raise exception 'Only an approved driver partner can accept a request.';
  end if;
  if coalesce(job_id, '') = '' then
    raise exception 'Choose a request.';
  end if;
  select * into booking from public.pickup_bookings where id = job_id for update;
  if found then
    current_driver := booking.payload #>> '{driver,partnerId}';
    if booking.payload->>'status' is distinct from 'pending_driver' and current_driver is distinct from uid::text then
      raise exception 'Another driver has already accepted this request.';
    end if;
    if current_driver is distinct from uid::text then
      update public.pickup_bookings
      set payload = jsonb_set(jsonb_set(booking.payload, '{status}', '"driver_assigned"'), '{driver}', driver)
      where id = booking.id;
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
      select booking.id, 'admin', left(person, 120), person || ' accepted your airport pickup.'
      where request.id is not null
        and not exists (
          select 1 from public.request_messages
          where request_id = booking.id and body = person || ' accepted your airport pickup.'
        );
      if request.user_id is not null then
        insert into public.account_notices (account_id, channel, subject, body)
        values (
          request.user_id,
          'in_app',
          person || ' accepted your request',
          person || ' accepted your airport pickup. Open the booking to see their photo, car, number plate, and to call or chat.'
        );
      end if;
    end if;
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

create or replace function public.driver_job_messages(job_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  allowed boolean := false;
begin
  if uid is null or coalesce(job_id, '') = '' then
    return '[]'::jsonb;
  end if;
  select true into allowed
  from public.service_requests as request
  where request.id = job_id
    and (
      request.user_id = uid
      or lower(request.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      or request.details->>'driverId' = uid::text
    );
  if not coalesce(allowed, false) then
    select true into allowed
    from public.pickup_bookings as booking
    where booking.id = job_id
      and (
        lower(booking.payload #>> '{passenger,email}') = lower(coalesce(auth.jwt() ->> 'email', ''))
        or booking.payload #>> '{driver,partnerId}' = uid::text
      );
  end if;
  if not coalesce(allowed, false) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', message.id,
      'role', message.author_role,
      'name', message.author_name,
      'body', message.body,
      'createdAt', message.created_at
    ) order by message.created_at)
    from public.request_messages as message
    where message.request_id = job_id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.send_driver_job_message(job_id text, message text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  driver jsonb := public.driver_snapshot();
  request public.service_requests%rowtype;
  booking public.pickup_bookings%rowtype;
  has_request boolean := false;
  has_booking boolean := false;
  person text;
  rider boolean := false;
  assigned text := '';
begin
  if uid is null then
    raise exception 'Sign in again to send a message.';
  end if;
  if length(trim(coalesce(message, ''))) = 0 then
    raise exception 'Write a message before sending it.';
  end if;
  select * into request from public.service_requests where id = job_id;
  has_request := found;
  select * into booking from public.pickup_bookings where id = job_id;
  has_booking := found;
  if not has_request and not has_booking then
    raise exception 'That request could not be found.';
  end if;
  rider := (has_request and request.user_id = uid)
    or lower(coalesce(case when has_request then request.email else null end, case when has_booking then booking.payload #>> '{passenger,email}' else null end, '')) = lower(coalesce(auth.jwt() ->> 'email', ''));
  if rider then
    select trim(concat_ws(' ', nullif(first_name, ''), nullif(last_name, ''))) into person from public.profiles where id = uid;
    person := coalesce(nullif(person, ''), case when has_request then nullif(request.full_name, '') else null end, 'Member');
    insert into public.request_messages (request_id, author_role, author_name, body)
    values (job_id, 'user', left(person, 120), left(trim(message), 2000));
    return person;
  end if;
  assigned := coalesce(case when has_request then request.details->>'driverId' else null end, case when has_booking then booking.payload #>> '{driver,partnerId}' else null end, '');
  if driver is null or assigned is distinct from uid::text then
    raise exception 'Only the accepted driver can reply on this request.';
  end if;
  person := driver->>'name';
  insert into public.request_messages (request_id, author_role, author_name, body)
  values (job_id, 'admin', left(person, 120), left(trim(message), 2000));
  if has_request and request.user_id is not null then
    insert into public.account_notices (account_id, channel, subject, body)
    values (request.user_id, 'in_app', person || ' sent a message', left(trim(message), 240));
  end if;
  return person;
end;
$$;

drop policy if exists "Read own driver documents" on storage.objects;
create policy "Read own driver documents" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'driver-documents'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_dashboard_admin()
      or exists (
        select 1 from public.pickup_bookings as booking
        where booking.payload #>> '{driver,partnerId}' = (storage.foldername(name))[1]
          and lower(booking.payload #>> '{passenger,email}') = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
      or exists (
        select 1 from public.service_requests as request
        where request.details->>'driverId' = (storage.foldername(name))[1]
          and (request.user_id = auth.uid() or lower(request.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      )
    )
  );

revoke all on function public.driver_snapshot() from public, anon;
revoke all on function public.list_driver_jobs() from public, anon;
revoke all on function public.accept_driver_job(text) from public, anon;
revoke all on function public.driver_job_messages(text) from public, anon;
revoke all on function public.send_driver_job_message(text, text) from public, anon;
grant execute on function public.driver_snapshot() to authenticated;
grant execute on function public.list_driver_jobs() to authenticated;
grant execute on function public.accept_driver_job(text) to authenticated;
grant execute on function public.driver_job_messages(text) to authenticated;
grant execute on function public.send_driver_job_message(text, text) to authenticated;
