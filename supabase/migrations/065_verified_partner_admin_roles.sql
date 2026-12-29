create or replace function public.protect_partner_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sql_admin boolean := session_user in ('postgres', 'supabase_admin')
    and coalesce(nullif(current_setting('role', true), ''), 'none') in ('none', 'postgres', 'supabase_admin');
begin
  if tg_op = 'INSERT' then
    if new.partner_verified or new.partner_verified_at is not null or coalesce(new.partner_verified_by, '') <> '' then
      if not sql_admin and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and not public.is_dashboard_admin() then
        new.partner_verified := false;
        new.partner_verified_at := null;
        new.partner_verified_by := '';
      end if;
    end if;
    return new;
  end if;

  if new.partner_verified is distinct from old.partner_verified
     or new.partner_verified_at is distinct from old.partner_verified_at
     or new.partner_verified_by is distinct from old.partner_verified_by then
    if sql_admin or coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.is_dashboard_admin() then
      return new;
    end if;
    raise exception 'Only an administrator can change Verified Partner status.';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_partner_verified() from public, anon, authenticated;
