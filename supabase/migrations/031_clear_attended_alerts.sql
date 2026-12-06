alter table public.admin_notifications add column if not exists request_id text not null default '';
create index if not exists admin_notifications_request_idx on public.admin_notifications (request_id);

create or replace function public.notify_admins(kind text, title text, body text, href text, request_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.admin_notifications (kind, title, body, href, request_id)
  values (left(kind, 40), left(title, 160), left(coalesce(body, ''), 500), left(coalesce(href, '/admin'), 200), left(coalesce(request_id, ''), 80));
end;
$$;

revoke all on function public.notify_admins(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.notify_admins(text, text, text, text, text) to anon, authenticated;

create or replace function public.close_service_request(request_id text, token text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target text := request_id;
  request_kind text;
begin
  if not public.is_dashboard_admin() and not public.admin_token_matches(token) then
    raise exception 'Only an admin can end this chat.';
  end if;
  select kind into request_kind from public.service_requests where id = target;
  update public.service_requests
  set status = 'closed',
      closed_at = now()
  where id = target
    and status <> 'closed';
  if not found then
    raise exception 'That request could not be found.';
  end if;
  update public.admin_notifications
  set read = true
  where request_id = target
     or (
       request_id = ''
       and kind = request_kind
       and not exists (
         select 1 from public.service_requests
         where kind = request_kind
           and id <> target
           and status not in ('closed', 'completed', 'cancelled')
       )
     );
end;
$$;

update public.admin_notifications as notice
set read = true
where notice.read = false
  and not exists (
    select 1 from public.service_requests as request
    where request.kind = notice.kind
      and request.status not in ('closed', 'completed', 'cancelled')
  );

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
    perform public.notify_admins('pickup', 'Airport pickup from ' || coalesce(nullif(label, ''), 'a passenger'), place, '/admin/pickups', booking_id);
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
