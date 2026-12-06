create index if not exists admin_notifications_created_idx on public.admin_notifications (created_at desc);
create index if not exists admin_notifications_unread_idx on public.admin_notifications (created_at desc) where read = false;

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  month_start timestamptz := date_trunc('month', now());
begin
  if not public.is_dashboard_admin() then
    return null;
  end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users as account left join public.profiles as profile on profile.id = account.id where coalesce(profile.account_type, 'individual') <> 'partner'),
    'activeUsers', (select count(*) from auth.users as account left join public.profiles as profile on profile.id = account.id where coalesce(profile.account_type, 'individual') <> 'partner' and coalesce(profile.account_status, 'active') = 'active'),
    'partners', (select count(*) from public.profiles where account_type = 'partner'),
    'verifiedPartners', (select count(*) from public.profiles where account_type = 'partner' and verification_status = 'approved'),
    'pendingPartners', (select count(*) from public.profiles where account_type = 'partner' and verification_status = 'pending'),
    'newUsers', (select count(*) from auth.users as account left join public.profiles as profile on profile.id = account.id where coalesce(profile.account_type, 'individual') <> 'partner' and coalesce(profile.created_at, account.created_at) >= month_start),
    'newPartners', (select count(*) from public.profiles where account_type = 'partner' and created_at >= month_start),
    'requests', (select count(*) from public.service_requests),
    'openRequests', (select count(*) from public.service_requests where status not in ('closed', 'completed', 'cancelled')),
    'completedRequests', (select count(*) from public.service_requests where status in ('closed', 'completed', 'cancelled')),
    'revenuePence', (select coalesce(sum((payload->>'totalPence')::bigint), 0) from public.pickup_bookings where coalesce(payload->>'paidAt', '') <> ''),
    'monthRevenuePence', (select coalesce(sum((payload->>'totalPence')::bigint), 0) from public.pickup_bookings where left(coalesce(payload->>'paidAt', ''), 7) = to_char(now(), 'YYYY-MM')),
    'aiToday', (select count(*) from public.assistant_threads where updated_at >= date_trunc('day', now())),
    'userMonths', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'value', total)) from (select to_char(date_trunc('month', coalesce(profile.created_at, account.created_at)), 'YYYY-MM') as month, count(*) as total from auth.users as account left join public.profiles as profile on profile.id = account.id where coalesce(profile.account_type, 'individual') <> 'partner' and coalesce(profile.created_at, account.created_at) >= month_start - interval '5 months' group by 1) as rows), '[]'::jsonb),
    'partnerMonths', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'value', total)) from (select to_char(date_trunc('month', created_at), 'YYYY-MM') as month, count(*) as total from public.profiles where account_type = 'partner' and created_at >= month_start - interval '5 months' group by 1) as rows), '[]'::jsonb),
    'requestMonths', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'value', total)) from (select to_char(date_trunc('month', created_at), 'YYYY-MM') as month, count(*) as total from public.service_requests where created_at >= month_start - interval '5 months' group by 1) as rows), '[]'::jsonb),
    'revenueMonths', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'value', total)) from (select left(payload->>'paidAt', 7) as month, coalesce(sum((payload->>'totalPence')::bigint), 0) / 100 as total from public.pickup_bookings where left(coalesce(payload->>'paidAt', ''), 7) >= to_char(month_start - interval '5 months', 'YYYY-MM') group by 1) as rows), '[]'::jsonb),
    'aiMonths', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'value', total)) from (select to_char(date_trunc('month', updated_at), 'YYYY-MM') as month, count(*) as total from public.assistant_threads where updated_at >= month_start - interval '5 months' group by 1) as rows), '[]'::jsonb),
    'kinds', coalesce((select jsonb_object_agg(kind, total) from (select kind, count(*) as total from public.service_requests group by kind) as rows), '{}'::jsonb),
    'cities', coalesce((select jsonb_agg(jsonb_build_object('label', city, 'value', total) order by total desc) from (select city, count(*) as total from (select city from public.accommodation_requests where city <> '' union all select coalesce(payload #>> '{destination,city}', payload #>> '{destination,label}', '') as city from public.pickup_bookings) as places where city <> '' group by city order by total desc limit 6) as rows), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.admin_overview() from public, anon, authenticated;
grant execute on function public.admin_overview() to authenticated;
