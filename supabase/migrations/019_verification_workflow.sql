alter table public.partner_applications
  add column if not exists info_deadline timestamptz,
  add column if not exists reminders text not null default '';

create or replace function public.open_additional_information(account uuid, detail text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  partner_email text;
  current_status text;
  current_deadline timestamptz;
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an admin can request more information.';
  end if;
  select status, info_deadline into current_status, current_deadline
  from public.partner_applications where user_id = account;
  select lower(email) into partner_email from auth.users where id = account;
  if current_status = 'approved' then
    return '';
  end if;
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
    'Our verification team has reviewed your application and requires additional information before your account can be approved. ' || left(coalesce(detail, ''), 800) || ' You have 5 days to submit the requested documents. Open Verification and upload only those documents.'
  );
  return coalesce(partner_email, '');
end;
$$;

create or replace function public.resubmit_partner_documents()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  current_status text;
begin
  if uid is null then
    return false;
  end if;
  select status into current_status from public.partner_applications where user_id = uid;
  if current_status not in ('more_info', 'expired') then
    return false;
  end if;
  if exists (
    select 1 from public.account_documents
    where account_id = uid and status in ('requested', 'rejected')
  ) then
    return false;
  end if;
  if not exists (
    select 1 from public.account_documents
    where account_id = uid and status = 'pending'
  ) then
    return false;
  end if;
  update public.partner_applications
  set status = 'pending', info_deadline = null, reminders = '', updated_at = now()
  where user_id = uid;
  update public.profiles set verification_status = 'pending' where id = uid;
  insert into public.account_notices (account_id, channel, subject, body)
  values (uid, 'in_app', 'Documents received', 'Your documents have been received and are under review. You will be notified when a decision is made.');
  perform public.notify_admins('verification', 'Partner documents resubmitted', 'A partner uploaded the requested documents and is ready for review again.', '/admin/verification');
  return true;
end;
$$;

create or replace function public.sync_partner_deadline()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  current_status text;
  current_deadline timestamptz;
  current_note text;
  current_reminders text;
  claimed text[] := array[]::text[];
  started timestamptz;
  outstanding text[];
  just_expired boolean := false;
begin
  if uid is null then
    return '{}'::jsonb;
  end if;
  select status, info_deadline, review_note, reminders
  into current_status, current_deadline, current_note, current_reminders
  from public.partner_applications where user_id = uid;
  select coalesce(array_agg(kind), array[]::text[]) into outstanding
  from public.account_documents
  where account_id = uid and status in ('requested', 'rejected');
  if current_status = 'more_info' and current_deadline is not null and current_deadline <= now() and cardinality(outstanding) > 0 then
    update public.partner_applications
    set status = 'expired', reminders = reminders || ' expired', updated_at = now()
    where user_id = uid;
    update public.profiles set verification_status = 'expired' where id = uid;
    insert into public.account_notices (account_id, channel, subject, body)
    values (uid, 'in_app', 'Verification expired', 'The 5 days to submit the requested documents have ended. Your partner dashboard is temporarily restricted. Sign in and upload the outstanding documents to start the review again.');
    current_status := 'expired';
    just_expired := true;
  elsif current_status = 'more_info' and current_deadline is not null and current_deadline > now() then
    started := current_deadline - interval '5 days';
    if now() >= started + interval '2 days' and current_reminders not like '%day2%' then
      claimed := claimed || 'day2';
      current_reminders := current_reminders || ' day2';
    end if;
    if now() >= started + interval '4 days' and current_reminders not like '%day4%' then
      claimed := claimed || 'day4';
      current_reminders := current_reminders || ' day4';
    end if;
    if current_deadline - now() <= interval '1 day' and current_reminders not like '%final%' then
      claimed := claimed || 'final';
      current_reminders := current_reminders || ' final';
    end if;
    if cardinality(claimed) > 0 then
      update public.partner_applications set reminders = current_reminders where user_id = uid;
      insert into public.account_notices (account_id, channel, subject, body)
      values (uid, 'in_app', 'Verification reminder', 'Please upload the requested documents before the 5-day deadline. Open Verification to see what is still needed.');
    end if;
  end if;
  return jsonb_build_object(
    'status', coalesce(current_status, 'draft'),
    'deadline', current_deadline,
    'reviewNote', coalesce(current_note, ''),
    'outstanding', to_jsonb(outstanding),
    'reminders', to_jsonb(claimed),
    'expired', just_expired
  );
end;
$$;

create or replace function public.review_partner_application(account uuid, decision text, note text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  reviewer text := lower(coalesce(auth.jwt() ->> 'email', ''));
  partner_email text;
  subject text;
  body text;
  current_deadline timestamptz;
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an admin can review a partner application.';
  end if;
  if decision not in ('approved', 'rejected', 'more_info', 'note') then
    raise exception 'Choose approve, reject, or request more information.';
  end if;
  select lower(email) into partner_email from auth.users where id = account;
  select info_deadline into current_deadline from public.partner_applications where user_id = account;
  if decision = 'note' then
    update public.partner_applications
    set internal_note = left(coalesce(note, ''), 2000), updated_at = now()
    where user_id = account;
  else
    update public.partner_applications
    set status = decision,
        review_note = left(coalesce(note, ''), 2000),
        reviewed_by = reviewer,
        reviewed_at = now(),
        info_deadline = case
          when decision = 'approved' then null
          when decision = 'more_info' and current_deadline is not null and current_deadline > now() then current_deadline
          when decision = 'more_info' then now() + interval '5 days'
          else info_deadline
        end,
        reminders = case when decision in ('approved', 'more_info') and not (decision = 'more_info' and current_deadline is not null and current_deadline > now()) then '' else reminders end,
        updated_at = now()
    where user_id = account;
    update public.profiles set verification_status = decision where id = account;
    if decision = 'approved' then
      perform public.apply_partner_approval(account);
    end if;
    subject := case decision
      when 'approved' then 'Verification complete'
      when 'rejected' then 'Your SettlingIN partner application was not approved'
      else 'Additional Information Required'
    end;
    body := case decision
      when 'approved' then 'Congratulations! Your verification has been successfully completed. Your SettlingIN Partner account is now fully verified, and you can start using your Partner Dashboard and receiving customer requests.'
      when 'rejected' then 'Your application was not approved. ' || left(coalesce(note, ''), 500) || ' You can update your documents and submit again.'
      else 'Our verification team has reviewed your application and requires additional information before your account can be approved. ' || left(coalesce(note, ''), 800) || ' You have 5 days to submit the requested documents.'
    end;
    insert into public.account_notices (account_id, channel, subject, body)
    values (account, 'in_app', subject, body);
  end if;
  insert into public.admin_audit (admin_name, action, target, account_id, next_value, status)
  values (reviewer, 'review-partner', decision, account, left(coalesce(note, ''), 500), 'ok');
  return coalesce(partner_email, '');
end;
$$;

revoke all on function public.open_additional_information(uuid, text) from public, anon, authenticated;
revoke all on function public.resubmit_partner_documents() from public, anon, authenticated;
revoke all on function public.sync_partner_deadline() from public, anon, authenticated;
grant execute on function public.open_additional_information(uuid, text) to authenticated;
grant execute on function public.resubmit_partner_documents() to authenticated;
grant execute on function public.sync_partner_deadline() to authenticated;
