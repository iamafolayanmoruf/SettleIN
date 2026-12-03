create or replace function public.open_additional_information(account uuid, detail text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  partner_email text;
  current_deadline timestamptz;
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an admin can request more information.';
  end if;
  select info_deadline into current_deadline
  from public.partner_applications where user_id = account;
  select lower(email) into partner_email from auth.users where id = account;
  update public.partner_applications
  set status = 'more_info',
      review_note = left(coalesce(detail, review_note), 2000),
      info_deadline = case when current_deadline is not null and current_deadline > now() then current_deadline else now() + interval '5 days' end,
      reminders = case when current_deadline is not null and current_deadline > now() then reminders else '' end,
      updated_at = now()
  where user_id = account;
  update public.profiles set verification_status = 'more_info' where id = account;
  insert into public.account_notices (account_id, channel, subject, body)
  values (
    account,
    'in_app',
    'Additional Information Required',
    'Our verification team needs another document before verification can be complete. ' || left(coalesce(detail, ''), 800) || ' You have 5 days to upload it. Open Verification and send only that document.'
  );
  return coalesce(partner_email, '');
end;
$$;

create or replace function public.settle_partner_documents(account uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  partner_email text;
  waiting integer;
  reviewing integer;
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an admin can update verification.';
  end if;
  select count(*) into waiting from public.account_documents where account_id = account and status in ('requested', 'rejected');
  select count(*) into reviewing from public.account_documents where account_id = account and status = 'pending';
  select lower(email) into partner_email from auth.users where id = account;
  if waiting > 0 then
    update public.partner_applications set status = 'more_info', updated_at = now() where user_id = account;
    update public.profiles set verification_status = 'more_info' where id = account;
    return 'more_info';
  end if;
  if reviewing > 0 then
    update public.partner_applications
    set status = 'pending', info_deadline = null, reminders = '', updated_at = now()
    where user_id = account;
    update public.profiles set verification_status = 'pending' where id = account;
    return 'pending';
  end if;
  update public.partner_applications
  set status = 'approved', info_deadline = null, reminders = '', review_note = '', updated_at = now()
  where user_id = account;
  update public.profiles set verification_status = 'approved' where id = account;
  insert into public.account_notices (account_id, channel, subject, body)
  values (
    account,
    'in_app',
    'Verification complete',
    'Congratulations! Your verification has been successfully completed. Your SettlingIN Partner account is now fully verified, and you can start using your Partner Dashboard and receiving customer requests.'
  );
  return coalesce(partner_email, 'approved');
end;
$$;

revoke all on function public.settle_partner_documents(uuid) from public, anon, authenticated;
grant execute on function public.settle_partner_documents(uuid) to authenticated;
