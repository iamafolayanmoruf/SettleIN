alter table public.service_requests
  add column if not exists details jsonb not null default '{}'::jsonb,
  add column if not exists assignee text not null default '',
  add column if not exists completion_summary text not null default '',
  add column if not exists history jsonb not null default '{}'::jsonb;

update public.service_requests as request
set details = jsonb_strip_nulls(jsonb_build_object(
  'destination', stay.city,
  'area', nullif(stay.area, ''),
  'checkIn', stay.move_in_date,
  'stay', stay.stay_length,
  'guests', stay.occupants,
  'budget', stay.budget,
  'type', stay.accommodation_type,
  'requirements', nullif(stay.notes, ''),
  'phone', stay.phone
))
from public.accommodation_requests as stay
where request.id = stay.id
  and request.kind = 'accommodation'
  and request.details = '{}'::jsonb;

update public.service_requests as request
set details = jsonb_strip_nulls(jsonb_build_object(
  'pickupDate', booking.payload #>> '{flight,arrivalDate}',
  'pickupTime', booking.payload #>> '{flight,arrivalTime}',
  'airport', booking.payload #>> '{flight,airportLabel}',
  'flight', nullif(trim(concat_ws(' ', booking.payload #>> '{flight,airline}', booking.payload #>> '{flight,flightNumber}')), ''),
  'dropOff', booking.payload #>> '{destination,label}',
  'passengers', booking.payload #>> '{flight,passengers}',
  'luggage', nullif(trim(concat_ws(', ',
    case when coalesce(booking.payload #>> '{flight,largeBags}', '') <> '' then (booking.payload #>> '{flight,largeBags}') || ' large bags' else null end,
    case when coalesce(booking.payload #>> '{flight,cabinBags}', '') <> '' then (booking.payload #>> '{flight,cabinBags}') || ' cabin bags' else null end
  )), ''),
  'phone', booking.payload #>> '{passenger,phone}'
))
from public.pickup_bookings as booking
where request.id = booking.id
  and request.kind = 'pickup'
  and request.details = '{}'::jsonb;

create or replace function public.admin_read_service_requests(filter text default '', token text default '', include_messages boolean default true)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_dashboard_admin() and not public.admin_token_matches(token) then
    return null;
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(item) order by item.created_at desc)
    from (
      select
        request.id,
        request.user_id,
        request.email,
        request.full_name,
        request.kind,
        request.title,
        request.summary,
        request.status,
        request.admin_reply,
        request.replied_at,
        request.closed_at,
        request.created_at,
        request.details,
        request.assignee,
        request.completion_summary,
        request.history,
        case when include_messages then coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', message.id,
            'author_role', message.author_role,
            'author_name', message.author_name,
            'body', message.body,
            'created_at', message.created_at
          ) order by message.created_at)
          from public.request_messages as message
          where message.request_id = request.id
        ), '[]'::jsonb) else '[]'::jsonb end as messages
      from public.service_requests as request
      where case
        when filter = 'closed' then request.status in ('closed', 'completed', 'cancelled')
        when filter = '' then request.status not in ('closed', 'completed', 'cancelled')
        else request.kind = filter and request.status not in ('closed', 'completed', 'cancelled')
      end
      order by request.created_at desc
      limit 200
    ) as item
  ), '[]'::jsonb);
end;
$$;

create or replace function public.complete_service_request(request_id text, summary text default '', assignee_name text default '', token text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  request public.service_requests%rowtype;
  conversation jsonb;
  person text := left(coalesce(assignee_name, ''), 120);
begin
  if not public.is_dashboard_admin() and not public.admin_token_matches(token) then
    raise exception 'Only the support team can complete this request.';
  end if;
  select * into request from public.service_requests where id = request_id;
  if request.id is null then
    raise exception 'That request could not be found.';
  end if;
  if request.status in ('closed', 'completed', 'cancelled') then
    raise exception 'That request is already finished.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', message.id,
    'role', message.author_role,
    'name', message.author_name,
    'body', message.body,
    'createdAt', message.created_at
  ) order by message.created_at), '[]'::jsonb)
  into conversation
  from public.request_messages as message
  where message.request_id = request.id;
  if person = '' then
    person := request.assignee;
  end if;
  update public.service_requests
  set status = 'completed',
      closed_at = now(),
      assignee = person,
      completion_summary = left(coalesce(nullif(trim(summary), ''), 'Completed by the support team.'), 2000),
      history = jsonb_build_object(
        'requestId', request.id,
        'requestType', request.kind,
        'dateCreated', request.created_at,
        'dateCompleted', now(),
        'finalStatus', 'completed',
        'conversation', conversation,
        'documents', case when jsonb_typeof(request.details -> 'documents') = 'array' then request.details -> 'documents' else '[]'::jsonb end,
        'payments', case when jsonb_typeof(request.details -> 'payments') = 'array' then request.details -> 'payments' else '[]'::jsonb end,
        'notes', coalesce(request.details ->> 'notes', request.summary),
        'assignee', person,
        'completionSummary', left(coalesce(nullif(trim(summary), ''), 'Completed by the support team.'), 2000),
        'details', request.details
      )
  where id = request.id;
  update public.admin_notifications set read = true where request_id = request.id;
  if request.user_id is not null and exists (select 1 from public.profiles where id = request.user_id) then
    insert into public.account_notices (account_id, channel, subject, body)
    values (
      request.user_id,
      'in_app',
      'Your ' || request.title || ' request is complete',
      'It is saved in My requests. ' || left(coalesce(nullif(trim(summary), ''), 'The support team marked this request complete.'), 500)
    );
  end if;
end;
$$;

create or replace function public.send_request_message(request_id text, message text, token text default '', author_name text default '')
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  request public.service_requests%rowtype;
  sender uuid := auth.uid();
  admin_sender boolean := public.is_dashboard_admin() or public.admin_token_matches(token);
  person text;
begin
  if length(trim(coalesce(message, ''))) = 0 then
    raise exception 'Write a message before sending it.';
  end if;
  select * into request from public.service_requests where id = request_id;
  if request.id is null then
    raise exception 'That request could not be found.';
  end if;
  if request.status in ('closed', 'completed', 'cancelled') then
    raise exception 'This chat has ended.';
  end if;
  if admin_sender then
    if sender is not null then
      select trim(concat_ws(' ', nullif(first_name, ''), nullif(last_name, '')))
        into person
      from public.profiles
      where id = sender;
    end if;
    person := coalesce(nullif(person, ''), nullif(trim(author_name), ''), 'Support team');
    insert into public.request_messages (request_id, author_role, author_name, body)
    values (request.id, 'admin', left(person, 120), left(trim(message), 2000));
    update public.service_requests
    set admin_reply = left(trim(message), 2000),
        status = case when status = 'submitted' then 'in_progress' else status end,
        replied_at = now()
    where id = request.id;
    if request.user_id is not null and exists (select 1 from public.profiles where id = request.user_id) then
      insert into public.account_notices (account_id, channel, subject, body)
      values (request.user_id, 'in_app', 'The support team replied to your ' || request.title, left(trim(message), 2000) || ' Open My requests to read the chat.');
    end if;
    return request.email;
  end if;
  if sender is null or (request.user_id is distinct from sender and lower(request.email) <> lower(coalesce(auth.jwt() ->> 'email', ''))) then
    raise exception 'Sign in again to reply.';
  end if;
  select trim(concat_ws(' ', nullif(first_name, ''), nullif(last_name, '')))
    into person
  from public.profiles
  where id = sender;
  person := coalesce(nullif(person, ''), nullif(request.full_name, ''), nullif(request.email, ''), 'Member');
  insert into public.request_messages (request_id, author_role, author_name, body)
  values (request.id, 'user', left(person, 120), left(trim(message), 2000));
  return request.email;
end;
$$;

create or replace function public.save_pickup_booking(booking_id text, payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  fresh boolean;
  rider uuid := auth.uid();
  mail text := lower(coalesce(payload #>> '{passenger,email}', ''));
  label text := trim(coalesce(payload #>> '{passenger,firstName}', '') || ' ' || coalesce(payload #>> '{passenger,lastName}', ''));
  place text := coalesce(payload #>> '{flight,airportLabel}', '');
  facts jsonb;
begin
  fresh := not exists (select 1 from public.pickup_bookings where id = booking_id);
  insert into public.pickup_bookings (id, payload, created_at)
  values (booking_id, payload, coalesce(case when coalesce(payload->>'createdAt', '') ~ '^\d{4}-' then (payload->>'createdAt')::timestamptz else null end, now()))
  on conflict (id) do update set payload = excluded.payload;
  facts := jsonb_strip_nulls(jsonb_build_object(
    'pickupDate', payload #>> '{flight,arrivalDate}',
    'pickupTime', payload #>> '{flight,arrivalTime}',
    'airport', payload #>> '{flight,airportLabel}',
    'flight', nullif(trim(concat_ws(' ', payload #>> '{flight,airline}', payload #>> '{flight,flightNumber}')), ''),
    'dropOff', payload #>> '{destination,label}',
    'passengers', payload #>> '{flight,passengers}',
    'luggage', nullif(trim(concat_ws(', ',
      case when coalesce(payload #>> '{flight,largeBags}', '') <> '' then (payload #>> '{flight,largeBags}') || ' large bags' else null end,
      case when coalesce(payload #>> '{flight,cabinBags}', '') <> '' then (payload #>> '{flight,cabinBags}') || ' cabin bags' else null end
    )), ''),
    'phone', payload #>> '{passenger,phone}',
    'notes', nullif(payload #>> '{flight,notes}', '')
  ));
  if fresh then
    insert into public.service_requests (id, user_id, email, full_name, kind, title, summary, details)
    values (
      booking_id,
      rider,
      mail,
      label,
      'pickup',
      'Airport pickup',
      left(trim(both ' ·' from concat_ws(' · ', nullif(label, ''), place, payload #>> '{destination,label}')), 500),
      facts
    )
    on conflict (id) do nothing;
    perform public.notify_admins('pickup', 'Airport pickup from ' || coalesce(nullif(label, ''), 'a passenger'), place, '/admin/pickups', booking_id);
  else
    update public.service_requests
    set details = facts
    where id = booking_id
      and kind = 'pickup'
      and status not in ('closed', 'completed', 'cancelled');
  end if;
  if coalesce(payload->>'status', '') in ('completed', 'cancelled') then
    update public.service_requests
    set status = 'closed',
        closed_at = coalesce(closed_at, now())
    where id = booking_id
      and status not in ('closed', 'completed', 'cancelled');
    update public.admin_notifications set read = true where request_id = booking_id;
  end if;
end;
$$;

revoke all on function public.complete_service_request(text, text, text, text) from public, anon, authenticated;
grant execute on function public.complete_service_request(text, text, text, text) to anon, authenticated;
