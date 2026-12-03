create or replace function public.is_dashboard_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users as account
    where account.id = auth.uid()
      and account.email_confirmed_at is not null
      and (
        lower(account.email) = 'insettle7@gmail.com'
        or exists (
          select 1
          from public.admin_staff as staff
          where lower(staff.email) = lower(account.email)
            and staff.status = 'active'
        )
      )
  );
$$;

create or replace function public.admin_account_directory()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_dashboard_admin() then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(entry) order by entry.created_at desc nulls last)
    from (
      select
        account.id,
        account.email,
        account.email_confirmed_at,
        account.last_sign_in_at,
        coalesce(profile.created_at, account.created_at) as created_at,
        profile.first_name,
        profile.other_name,
        profile.last_name,
        profile.phone,
        profile.city,
        profile.area,
        profile.postcode,
        profile.nationality,
        profile.account_type,
        profile.partner_role,
        profile.account_status,
        profile.verification_status,
        profile.business_name,
        profile.avatar_url,
        profile.logo_url,
        profile.featured,
        profile.hidden_from_search,
        profile.referral_source
      from auth.users as account
      left join public.profiles as profile on profile.id = account.id
    ) as entry
  ), '[]'::jsonb);
end;
$$;

create or replace function public.notify_admins(kind text, title text, body text, href text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.admin_notifications (kind, title, body, href)
  values (left(kind, 40), left(title, 160), left(coalesce(body, ''), 500), left(coalesce(href, '/admin'), 200));
end;
$$;

create or replace function public.open_support_ticket(sender_name text, sender_email text, topic text, message text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ticket uuid;
begin
  insert into public.support_tickets (name, email, topic)
  values (left(coalesce(sender_name, ''), 120), left(coalesce(sender_email, ''), 180), left(coalesce(topic, 'Support'), 120))
  returning id into ticket;
  insert into public.support_messages (ticket_id, author, body, internal)
  values (ticket, left(coalesce(sender_email, 'member'), 180), left(message, 4000), false);
  perform public.notify_admins('support', 'Support: ' || left(coalesce(topic, 'Support'), 80), left(message, 180), '/admin/support');
  return ticket;
end;
$$;

create or replace function public.open_report(kind text, reporter_name text, reporter_email text, reported_name text, description text, evidence_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.reports (kind, reporter_name, reporter_email, reported_name, description, evidence_url)
  values (
    left(kind, 40),
    left(coalesce(reporter_name, ''), 120),
    left(coalesce(reporter_email, ''), 180),
    left(coalesce(reported_name, ''), 120),
    left(description, 4000),
    left(coalesce(evidence_url, ''), 500)
  );
  perform public.notify_admins('report', 'Report: ' || left(kind, 40), left(description, 180), '/admin/reports');
end;
$$;

revoke all on function public.is_dashboard_admin() from public;
revoke all on function public.admin_account_directory() from public;
grant execute on function public.is_dashboard_admin() to authenticated;
grant execute on function public.admin_account_directory() to authenticated;
grant execute on function public.notify_admins(text, text, text, text) to anon, authenticated;
grant execute on function public.open_support_ticket(text, text, text, text) to anon, authenticated;
grant execute on function public.open_report(text, text, text, text, text, text) to anon, authenticated;

do $$
declare
  target text;
begin
  foreach target in array array[
    'profiles',
    'accommodation_requests',
    'career_activity',
    'assistant_threads',
    'assistant_feedback',
    'admin_notes',
    'admin_audit',
    'account_documents',
    'account_notices',
    'support_tickets',
    'support_messages',
    'reports',
    'admin_notifications',
    'broadcasts',
    'pickup_bookings',
    'platform_settings',
    'knowledge_guides',
    'admin_staff'
  ]
  loop
    if to_regclass('public.' || target) is null then
      continue;
    end if;
    execute format('drop policy if exists "Dashboard admin" on public.%I', target);
    execute format(
      'create policy "Dashboard admin" on public.%I for all using (public.is_dashboard_admin()) with check (public.is_dashboard_admin())',
      target
    );
  end loop;
end;
$$;
