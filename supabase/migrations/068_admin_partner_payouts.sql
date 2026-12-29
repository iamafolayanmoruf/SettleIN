create or replace function public.payout_admin_allowed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_dashboard_admin()
    or coalesce(auth.jwt() ->> 'role', '') = 'service_role';
$$;

revoke all on function public.payout_admin_allowed() from public, anon;
grant execute on function public.payout_admin_allowed() to authenticated, service_role;

insert into public.driver_earnings (booking_id, partner_id, amount_pence, status)
select
  booking.id,
  (booking.payload #>> '{driver,partnerId}')::uuid,
  case when coalesce(booking.payload->>'totalPence', '') ~ '^[0-9]+$' then (booking.payload->>'totalPence')::int else 0 end,
  'pending'
from public.pickup_bookings as booking
where booking.payload->>'status' = 'completed'
  and coalesce(booking.payload #>> '{driver,partnerId}', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and not exists (
    select 1 from public.driver_earnings as earning where earning.booking_id = booking.id
  );

create or replace function public.admin_list_partner_payouts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  secret text;
begin
  if not public.payout_admin_allowed() then
    return '[]'::jsonb;
  end if;
  select partner_crypto.secret into secret from public.partner_crypto where id = 1;
  return coalesce((
    select jsonb_agg(item order by item->>'name')
    from (
      select jsonb_build_object(
        'partnerId', earning.partner_id,
        'name', trim(concat_ws(' ', nullif(profile.first_name, ''), nullif(profile.last_name, ''))),
        'email', coalesce(account.email, ''),
        'amountPence', sum(earning.amount_pence),
        'trips', count(*),
        'bankName', coalesce(bank.value->>'bankName', ''),
        'accountHolder', coalesce(bank.value->>'accountHolder', ''),
        'accountNumber', coalesce(bank.value->>'accountNumber', ''),
        'sortCode', coalesce(bank.value->>'sortCode', '')
      ) as item
      from public.driver_earnings as earning
      join public.profiles as profile on profile.id = earning.partner_id
      left join auth.users as account on account.id = earning.partner_id
      left join public.partner_applications as application on application.user_id = earning.partner_id
      left join lateral (
        select case
          when coalesce(application.bank_cipher, '') = '' then null
          else extensions.pgp_sym_decrypt(decode(application.bank_cipher, 'base64'), secret)::jsonb
        end as value
      ) as bank on true
      where earning.status in ('pending', 'available')
      group by earning.partner_id, profile.first_name, profile.last_name, account.email, bank.value
    ) as rows
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_pay_partner(partner uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  amount integer := 0;
  mail text := '';
  person text := '';
begin
  if not public.payout_admin_allowed() then
    raise exception 'Sign in on the Support Team desk to confirm a payout.';
  end if;
  select coalesce(sum(amount_pence), 0) into amount
  from public.driver_earnings
  where partner_id = partner and status in ('pending', 'available');
  if amount <= 0 then
    raise exception 'This partner has nothing waiting to be paid.';
  end if;
  update public.driver_earnings
  set status = 'paid',
      paid_at = now(),
      confirmed_at = coalesce(confirmed_at, now())
  where partner_id = partner and status in ('pending', 'available');
  update public.service_requests as request
  set details = coalesce(request.details, '{}'::jsonb) || jsonb_build_object('earningStatus', 'paid')
  from public.driver_earnings as earning
  where request.id = earning.booking_id
    and earning.partner_id = partner
    and earning.status = 'paid';
  select coalesce(email, '') into mail from auth.users where id = partner;
  select trim(concat_ws(' ', nullif(first_name, ''), nullif(last_name, ''))) into person from public.profiles where id = partner;
  insert into public.account_notices (account_id, channel, subject, body, category, href)
  values (
    partner,
    'in_app',
    'You have been paid',
    'SettlingIN has paid £' || trim(to_char(amount / 100.0, 'FM999990.00')) || '. The payment is marked paid on your payouts page.',
    'Payments',
    '/dashboard/payouts'
  );
  return jsonb_build_object('email', mail, 'name', coalesce(nullif(person, ''), 'Partner'), 'amountPence', amount);
end;
$$;

create or replace function public.list_my_driver_earnings()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Europe/London')::date;
  friday date := public.next_payout_friday(today);
begin
  if uid is null then
    return jsonb_build_object('pendingPence', 0, 'availablePence', 0, 'paidPence', 0, 'nextFriday', friday, 'items', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'pendingPence', coalesce((select sum(amount_pence) from public.driver_earnings where partner_id = uid and status in ('pending', 'available')), 0),
    'availablePence', 0,
    'paidPence', coalesce((select sum(amount_pence) from public.driver_earnings where partner_id = uid and status = 'paid'), 0),
    'nextFriday', friday,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'bookingId', earning.booking_id,
        'amountPence', earning.amount_pence,
        'status', case when earning.status = 'paid' then 'paid' else 'pending' end,
        'payoutOn', earning.payout_on,
        'paidAt', earning.paid_at,
        'completedAt', earning.completed_at,
        'summary', coalesce(booking.payload #>> '{flight,airportLabel}', 'Airport pickup')
      ) order by earning.completed_at desc)
      from public.driver_earnings as earning
      left join public.pickup_bookings as booking on booking.id = earning.booking_id
      where earning.partner_id = uid
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.admin_list_partner_payouts() from public, anon;
revoke all on function public.admin_pay_partner(uuid) from public, anon;
grant execute on function public.admin_list_partner_payouts() to authenticated, service_role;
grant execute on function public.admin_pay_partner(uuid) to authenticated, service_role;
grant execute on function public.list_my_driver_earnings() to authenticated;
