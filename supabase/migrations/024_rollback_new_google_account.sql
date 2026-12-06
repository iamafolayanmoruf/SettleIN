create or replace function public.rollback_new_google_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  created timestamptz;
  provider text;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select u.created_at, coalesce(u.raw_app_meta_data->>'provider', '')
    into created, provider
  from auth.users as u
  where u.id = uid;
  if created is null or created < now() - interval '15 minutes' then
    raise exception 'This account is already registered';
  end if;
  if provider <> 'google' and provider not like 'custom:%' then
    raise exception 'Only a new Google sign-in can be removed';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.rollback_new_google_account() from public;
grant execute on function public.rollback_new_google_account() to authenticated;
