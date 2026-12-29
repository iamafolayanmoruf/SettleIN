create or replace function public.admin_log_pickup_assignment(
  booking_id text,
  reference text,
  driver_name text,
  admin_email text,
  action text,
  reason text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an administrator can record a pickup assignment.';
  end if;
  insert into public.pickup_assignment_audit (booking_id, reference, driver_name, admin_email, action, reason)
  values (
    left(coalesce(booking_id, ''), 80),
    left(coalesce(reference, ''), 40),
    left(coalesce(driver_name, ''), 120),
    left(coalesce(admin_email, ''), 160),
    left(coalesce(action, ''), 40),
    left(coalesce(reason, ''), 400)
  );
end;
$$;

revoke all on function public.admin_log_pickup_assignment(text, text, text, text, text, text) from public, anon;
grant execute on function public.admin_log_pickup_assignment(text, text, text, text, text, text) to authenticated, service_role;
