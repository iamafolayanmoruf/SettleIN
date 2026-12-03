create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  person_email text;
begin
  if uid is null then
    raise exception 'Sign in again to delete this account.';
  end if;

  select lower(email) into person_email from auth.users where id = uid;
  if person_email is null then
    raise exception 'This account is already gone.';
  end if;

  delete from public.pickup_bookings
  where lower(coalesce(payload #>> '{passenger,email}', '')) = person_email;

  delete from public.reports
  where lower(reporter_email) = person_email;

  delete from public.support_tickets
  where lower(email) = person_email;

  delete from public.admin_audit
  where account_id = uid;

  delete from public.admin_staff
  where lower(email) = person_email;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
revoke all on function public.delete_own_account() from anon;
grant execute on function public.delete_own_account() to authenticated;

drop policy if exists "Delete own profile photo" on storage.objects;
create policy "Delete own profile photo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
