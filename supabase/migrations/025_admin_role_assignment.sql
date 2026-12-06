create or replace function public.is_super_admin()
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
            and staff.role = 'super'
        )
      )
  );
$$;

revoke all on function public.is_super_admin() from public;
grant execute on function public.is_super_admin() to authenticated;

drop policy if exists "Dashboard admin" on public.admin_staff;
drop policy if exists "Read own staff row" on public.admin_staff;
drop policy if exists "Admins read staff" on public.admin_staff;
drop policy if exists "Super admins write staff" on public.admin_staff;

create policy "Admins read staff" on public.admin_staff
  for select using (
    public.is_dashboard_admin()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

create policy "Super admins write staff" on public.admin_staff
  for all using (public.is_super_admin()) with check (public.is_super_admin());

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
        profile.referral_source,
        staff.role as admin_role,
        staff.status as admin_status
      from auth.users as account
      left join public.profiles as profile on profile.id = account.id
      left join public.admin_staff as staff on lower(staff.email) = lower(account.email)
    ) as entry
  ), '[]'::jsonb);
end;
$$;
