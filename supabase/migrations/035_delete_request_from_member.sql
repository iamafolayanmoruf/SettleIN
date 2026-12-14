create or replace function public.delete_accommodation_request(target_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  removed_stay int := 0;
  removed_service int := 0;
  caller_role text := coalesce(auth.role(), '');
begin
  if caller_role is distinct from 'service_role' and not public.is_dashboard_admin() then
    raise exception 'Only the support team can delete this request.';
  end if;
  delete from public.request_messages where request_id = target_id;
  delete from public.admin_notifications where request_id = target_id;
  delete from public.service_requests where id = target_id;
  get diagnostics removed_service = row_count;
  delete from public.accommodation_requests where id = target_id;
  get diagnostics removed_stay = row_count;
  if removed_service = 0 and removed_stay = 0 then
    raise exception 'That request could not be found.';
  end if;
end;
$$;

revoke all on function public.delete_accommodation_request(text) from public, anon, authenticated;
grant execute on function public.delete_accommodation_request(text) to anon, authenticated, service_role;
