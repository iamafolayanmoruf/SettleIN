alter table public.service_requests
  add column if not exists full_name text not null default '',
  add column if not exists closed_at timestamptz;

update public.service_requests as request
set full_name = trim(concat_ws(' ', nullif(profile.first_name, ''), nullif(profile.last_name, '')))
from public.profiles as profile
where profile.id = request.user_id
  and request.full_name = '';

create table if not exists public.request_messages (
  id uuid primary key default gen_random_uuid(),
  request_id text not null references public.service_requests (id) on delete cascade,
  author_role text not null check (author_role in ('user', 'admin')),
  author_name text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists request_messages_request_idx on public.request_messages (request_id, created_at);

alter table public.request_messages enable row level security;

drop policy if exists "Read request chats" on public.request_messages;
create policy "Read request chats" on public.request_messages
  for select using (
    public.is_dashboard_admin()
    or exists (
      select 1 from public.service_requests as request
      where request.id = request_id
        and (
          request.user_id = auth.uid()
          or lower(request.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  );

insert into public.request_messages (request_id, author_role, author_name, body, created_at)
select
  request.id,
  'user',
  coalesce(nullif(request.full_name, ''), nullif(request.email, ''), 'Member'),
  coalesce(nullif(request.summary, ''), request.title, 'Request'),
  request.created_at
from public.service_requests as request
where not exists (
  select 1 from public.request_messages as message
  where message.request_id = request.id and message.author_role = 'user'
);

insert into public.request_messages (request_id, author_role, author_name, body, created_at)
select
  request.id,
  'admin',
  'SettlingIN',
  request.admin_reply,
  coalesce(request.replied_at, request.created_at)
from public.service_requests as request
where length(trim(request.admin_reply)) > 0
  and not exists (
    select 1 from public.request_messages as message
    where message.request_id = request.id and message.author_role = 'admin'
  );

create or replace function public.fill_request_name()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  person text;
begin
  if new.full_name <> '' or new.user_id is null then
    return new;
  end if;
  select trim(concat_ws(' ', nullif(first_name, ''), nullif(last_name, '')))
    into person
  from public.profiles
  where id = new.user_id;
  if person is not null and person <> '' then
    new.full_name := person;
  end if;
  return new;
end;
$$;

drop trigger if exists fill_request_name on public.service_requests;
create trigger fill_request_name
  before insert on public.service_requests
  for each row execute function public.fill_request_name();

create or replace function public.open_request_chat()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.request_messages (request_id, author_role, author_name, body)
  values (
    new.id,
    'user',
    coalesce(nullif(new.full_name, ''), nullif(new.email, ''), 'Member'),
    left(coalesce(nullif(new.summary, ''), new.title, 'Request'), 2000)
  );
  return new;
end;
$$;

drop trigger if exists open_request_chat on public.service_requests;
create trigger open_request_chat
  after insert on public.service_requests
  for each row execute function public.open_request_chat();

drop function if exists public.admin_read_service_requests(text, text);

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
  if request.status = 'closed' then
    raise exception 'This chat has ended.';
  end if;
  if admin_sender then
    if sender is not null then
      select trim(concat_ws(' ', nullif(first_name, ''), nullif(last_name, '')))
        into person
      from public.profiles
      where id = sender;
    end if;
    person := coalesce(nullif(person, ''), nullif(trim(author_name), ''), 'SettlingIN');
    insert into public.request_messages (request_id, author_role, author_name, body)
    values (request.id, 'admin', left(person, 120), left(trim(message), 2000));
    update public.service_requests
    set admin_reply = left(trim(message), 2000),
        status = case when status = 'submitted' then 'replied' else status end,
        replied_at = now()
    where id = request.id;
    if request.user_id is not null and exists (select 1 from public.profiles where id = request.user_id) then
      insert into public.account_notices (account_id, channel, subject, body)
      values (request.user_id, 'in_app', 'SettlingIN replied to your ' || request.title, left(trim(message), 2000) || ' Open My bookings to read the chat.');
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

create or replace function public.close_service_request(request_id text, token text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_dashboard_admin() and not public.admin_token_matches(token) then
    raise exception 'Only an admin can end this chat.';
  end if;
  update public.service_requests
  set status = 'closed',
      closed_at = now()
  where id = request_id
    and status <> 'closed';
  if not found then
    raise exception 'That request could not be found.';
  end if;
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

revoke all on function public.admin_read_service_requests(text, text, boolean) from public, anon, authenticated;
revoke all on function public.send_request_message(text, text, text, text) from public, anon, authenticated;
revoke all on function public.close_service_request(text, text) from public, anon, authenticated;
revoke all on function public.save_pickup_booking(text, jsonb) from public, anon, authenticated;
grant execute on function public.admin_read_service_requests(text, text, boolean) to anon, authenticated;
grant execute on function public.send_request_message(text, text, text, text) to anon, authenticated;
grant execute on function public.close_service_request(text, text) to anon, authenticated;
grant execute on function public.save_pickup_booking(text, jsonb) to anon, authenticated;
