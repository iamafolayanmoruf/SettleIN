create table if not exists public.service_requests (
  id text primary key,
  user_id uuid references auth.users (id) on delete cascade,
  email text not null default '',
  kind text not null,
  title text not null default '',
  summary text not null default '',
  status text not null default 'submitted',
  admin_reply text not null default '',
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.service_requests enable row level security;

drop policy if exists "Read own service requests" on public.service_requests;
drop policy if exists "Insert own service requests" on public.service_requests;
drop policy if exists "Dashboard admin" on public.service_requests;

create policy "Read own service requests" on public.service_requests
  for select using (
    auth.uid() = user_id
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

create policy "Insert own service requests" on public.service_requests
  for insert with check (auth.uid() = user_id);

create policy "Dashboard admin" on public.service_requests
  for all using (public.is_dashboard_admin()) with check (public.is_dashboard_admin());

create index if not exists service_requests_created_idx on public.service_requests (created_at desc);
create index if not exists service_requests_kind_idx on public.service_requests (kind, created_at desc);

insert into public.service_requests (id, user_id, email, kind, title, summary, status, created_at)
select
  request.id,
  request.user_id,
  lower(request.email),
  'accommodation',
  'Accommodation',
  left(trim(both ' ·' from concat_ws(' · ', request.city, nullif(request.area, ''), request.accommodation_type, request.budget)), 500),
  case when request.status in ('submitted', 'in_progress', 'replied', 'completed') then request.status else 'submitted' end,
  request.created_at
from public.accommodation_requests as request
on conflict (id) do nothing;

insert into public.service_requests (id, user_id, email, kind, title, summary, status, created_at)
select
  left(coalesce(nullif(item->>'id', ''), career.user_id::text || '-' || search.ordinality::text), 80),
  career.user_id,
  lower(coalesce(account.email, '')),
  'job',
  'Job support',
  left(trim(both ' ·' from concat_ws(' · ', item->>'city', item->>'area', item->>'postcode', item->>'experience')), 500),
  'submitted',
  coalesce(case when coalesce(item->>'createdAt', '') ~ '^\d{4}-' then (item->>'createdAt')::timestamptz else null end, career.updated_at, now())
from public.career_activity as career
join auth.users as account on account.id = career.user_id
cross join lateral jsonb_array_elements(case when jsonb_typeof(career.searches) = 'array' then career.searches else '[]'::jsonb end) with ordinality as search(item, ordinality)
on conflict (id) do nothing;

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
    insert into public.service_requests (id, user_id, email, kind, title, summary)
    values (
      booking_id,
      rider,
      mail,
      'pickup',
      'Airport pickup',
      left(trim(both ' ·' from concat_ws(' · ', nullif(label, ''), place, payload #>> '{destination,label}')), 500)
    )
    on conflict (id) do nothing;
    perform public.notify_admins('pickup', 'Airport pickup from ' || coalesce(nullif(label, ''), 'a passenger'), place, '/admin/pickups');
  end if;
end;
$$;

create or replace function public.reply_service_request(request_id text, message text, next_status text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  partner uuid;
  partner_email text;
  request_title text;
  request_kind text;
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an admin can reply to a request.';
  end if;
  if next_status not in ('submitted', 'in_progress', 'replied', 'completed') then
    raise exception 'Choose a valid status.';
  end if;
  update public.service_requests
  set admin_reply = left(coalesce(message, ''), 2000),
      status = next_status,
      replied_at = case when length(trim(coalesce(message, ''))) > 0 then now() else replied_at end
  where id = request_id
  returning user_id, email, title, kind into partner, partner_email, request_title, request_kind;
  if partner_email is null then
    raise exception 'That request could not be found.';
  end if;
  if partner is not null and length(trim(coalesce(message, ''))) > 0 and exists (select 1 from public.profiles where id = partner) then
    insert into public.account_notices (account_id, channel, subject, body)
    values (
      partner,
      'in_app',
      'SettlingIN replied to your ' || request_title,
      left(message, 2000) || ' Open My bookings to continue.'
    );
  end if;
  return partner_email;
end;
$$;

revoke all on function public.save_pickup_booking(text, jsonb) from public, anon, authenticated;
revoke all on function public.reply_service_request(text, text, text) from public, anon, authenticated;
grant execute on function public.save_pickup_booking(text, jsonb) to anon, authenticated;
grant execute on function public.reply_service_request(text, text, text) to authenticated;
