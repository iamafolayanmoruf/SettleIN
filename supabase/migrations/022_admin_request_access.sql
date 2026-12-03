create table if not exists public.admin_gate (
  id integer primary key,
  token_hash text not null default ''
);

alter table public.admin_gate enable row level security;

insert into public.admin_gate (id, token_hash)
values (1, '')
on conflict (id) do nothing;

create or replace function public.admin_token_matches(token text)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select coalesce(token, '') <> ''
    and exists (
      select 1
      from public.admin_gate
      where id = 1
        and token_hash <> ''
        and token_hash = encode(extensions.digest(convert_to(token, 'utf8'), 'sha256'), 'hex')
    );
$$;

create or replace function public.remember_admin_token(token text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_dashboard_admin() then
    return;
  end if;
  if coalesce(token, '') = '' then
    return;
  end if;
  insert into public.admin_gate (id, token_hash)
  values (1, encode(extensions.digest(convert_to(token, 'utf8'), 'sha256'), 'hex'))
  on conflict (id) do update
  set token_hash = excluded.token_hash;
end;
$$;

create or replace function public.admin_read_service_requests(filter text default '', token text default '')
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
      select id, user_id, email, kind, title, summary, status, admin_reply, replied_at, created_at
      from public.service_requests
      where filter = '' or kind = filter
      order by created_at desc
      limit 200
    ) as item
  ), '[]'::jsonb);
end;
$$;

drop function if exists public.reply_service_request(text, text, text);

create or replace function public.reply_service_request(request_id text, message text, next_status text, token text default '')
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  partner uuid;
  partner_email text;
  request_title text;
begin
  if not public.is_dashboard_admin() and not public.admin_token_matches(token) then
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
  returning user_id, email, title into partner, partner_email, request_title;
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

revoke all on function public.admin_token_matches(text) from public, anon, authenticated;
revoke all on function public.remember_admin_token(text) from public, anon, authenticated;
revoke all on function public.admin_read_service_requests(text, text) from public, anon, authenticated;
revoke all on function public.reply_service_request(text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_token_matches(text) to anon, authenticated;
grant execute on function public.remember_admin_token(text) to anon, authenticated;
grant execute on function public.admin_read_service_requests(text, text) to anon, authenticated;
grant execute on function public.reply_service_request(text, text, text, text) to anon, authenticated;
