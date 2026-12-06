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

update public.service_requests
set status = 'closed',
    closed_at = coalesce(closed_at, now())
where status in ('completed', 'cancelled')
  and closed_at is null;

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
begin
  fresh := not exists (select 1 from public.pickup_bookings where id = booking_id);
  insert into public.pickup_bookings (id, payload, created_at)
  values (booking_id, payload, coalesce(case when coalesce(payload->>'createdAt', '') ~ '^\d{4}-' then (payload->>'createdAt')::timestamptz else null end, now()))
  on conflict (id) do update set payload = excluded.payload;
  if fresh then
    insert into public.service_requests (id, user_id, email, full_name, kind, title, summary)
    values (
      booking_id,
      rider,
      mail,
      label,
      'pickup',
      'Airport pickup',
      left(trim(both ' ·' from concat_ws(' · ', nullif(label, ''), place, payload #>> '{destination,label}')), 500)
    )
    on conflict (id) do nothing;
    perform public.notify_admins('pickup', 'Airport pickup from ' || coalesce(nullif(label, ''), 'a passenger'), place, '/admin/pickups');
  end if;
  if coalesce(payload->>'status', '') in ('completed', 'cancelled') then
    update public.service_requests
    set status = 'closed',
        closed_at = coalesce(closed_at, now())
    where id = booking_id
      and status not in ('closed', 'completed', 'cancelled');
  end if;
end;
$$;
