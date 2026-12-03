-- Approving a partner copies the submitted answers and files onto the profile.

create or replace function public.partner_file_label(trail text)
returns text
language sql
immutable
as $$
  select case trail
    when 'identity.document' then 'Identity document'
    when 'identity.selfie' then 'Profile photo'
    when 'rightToWork.document' then 'Right to work document'
    when 'driver.licenceFront' then 'Driving licence (front)'
    when 'driver.licenceBack' then 'Driving licence (back)'
    when 'driver.photos.front' then 'Vehicle front'
    when 'driver.photos.rear' then 'Vehicle rear'
    when 'driver.photos.left' then 'Vehicle left side'
    when 'driver.photos.right' then 'Vehicle right side'
    when 'driver.photos.interior' then 'Vehicle interior'
    when 'driver.photos.boot' then 'Vehicle boot'
    when 'driver.insurance' then 'Insurance certificate'
    when 'driver.mot' then 'MOT certificate'
    when 'driver.v5c' then 'V5C logbook'
    when 'driver.privateHire' then 'Private hire licence'
    when 'assistant.dbs' then 'DBS certificate'
    when 'accommodation.proofOfAddress' then 'Proof of address'
    when 'accommodation.companyRegistration' then 'Company registration'
    else 'Document'
  end;
$$;

create or replace function public.keep_partner_file(account uuid, label text, path text, stored_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(path, '') = '' then
    return;
  end if;
  update public.account_documents
  set kind = left(label, 80),
      file_name = left(coalesce(nullif(stored_name, ''), label), 160),
      status = 'approved',
      review_note = 'Approved with the partner application.',
      updated_at = now()
  where account_id = account and file_url = path;
  if not found then
    insert into public.account_documents (account_id, kind, file_name, file_url, status, review_note)
    values (
      account,
      left(label, 80),
      left(coalesce(nullif(stored_name, ''), label), 160),
      path,
      'approved',
      'Approved with the partner application.'
    );
  end if;
end;
$$;

create or replace function public.keep_partner_files(account uuid, node jsonb, trail text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  key text;
  child jsonb;
begin
  if node is null or jsonb_typeof(node) <> 'object' then
    return;
  end if;
  if coalesce(node->>'path', '') <> '' and node ? 'fileName' then
    perform public.keep_partner_file(account, public.partner_file_label(trail), node->>'path', node->>'fileName');
    return;
  end if;
  for key, child in select * from jsonb_each(node)
  loop
    if jsonb_typeof(child) = 'object' then
      perform public.keep_partner_files(account, child, case when trail = '' then key else trail || '.' || key end);
    end if;
  end loop;
end;
$$;

create or replace function public.apply_partner_approval(account uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  payload jsonb;
  personal jsonb;
  professional jsonb;
  category text;
  days text;
begin
  select partner_applications.payload, partner_applications.category
  into payload, category
  from public.partner_applications
  where user_id = account;
  if payload is null then
    return;
  end if;
  personal := coalesce(payload->'personal', '{}'::jsonb);
  professional := coalesce(payload->'professional', '{}'::jsonb);
  days := case
    when jsonb_typeof(professional->'days') = 'array'
      then nullif(array_to_string(array(select jsonb_array_elements_text(professional->'days')), ', '), '')
    else null
  end;
  update public.profiles
  set first_name = coalesce(nullif(personal->>'firstName', ''), first_name),
      other_name = coalesce(nullif(personal->>'otherName', ''), other_name),
      last_name = coalesce(nullif(personal->>'lastName', ''), last_name),
      phone = coalesce(nullif(personal->>'phone', ''), phone),
      date_of_birth = case
        when personal->>'dateOfBirth' ~ '^\d{4}-\d{2}-\d{2}$' then (personal->>'dateOfBirth')::date
        else date_of_birth
      end,
      nationality = coalesce(nullif(personal->>'nationality', ''), nationality),
      city = coalesce(nullif(personal->>'city', ''), city),
      postcode = coalesce(nullif(personal->>'postcode', ''), postcode),
      address_line = coalesce(nullif(trim(concat_ws(' ', personal->>'houseNumber', personal->>'street')), ''), address_line),
      national_insurance = coalesce(nullif(payload->>'nationalInsurance', ''), national_insurance),
      cities_covered = coalesce(nullif(professional->>'cities', ''), cities_covered),
      areas_covered = coalesce(nullif(professional->>'areas', ''), areas_covered),
      postcodes_covered = coalesce(nullif(professional->>'postcodes', ''), postcodes_covered),
      website = coalesce(nullif(professional->>'website', ''), website),
      description = coalesce(nullif(professional->>'bio', ''), description),
      company_number = coalesce(nullif(professional->>'companyNumber', ''), company_number),
      business_name = coalesce(
        nullif(payload#>>'{accommodation,businessName}', ''),
        nullif(payload#>>'{recruitment,companyName}', ''),
        nullif(professional->>'companyName', ''),
        business_name
      ),
      emergency_contact = coalesce(nullif(trim(concat_ws(' · ', professional->>'emergencyName', professional->>'emergencyPhone')), ''), emergency_contact),
      working_hours = coalesce(nullif(professional->>'hours', ''), working_hours),
      availability = coalesce(days, availability),
      services_offered = coalesce(nullif(payload#>>'{assistant,skills}', ''), services_offered),
      partner_role = coalesce(nullif(category, ''), partner_role),
      verification_status = 'approved'
  where id = account;
  perform public.keep_partner_files(account, payload, '');
  update public.account_documents
  set status = 'approved', updated_at = now()
  where account_id = account and status <> 'approved';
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
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an admin can review a partner application.';
  end if;
  if decision not in ('approved', 'rejected', 'more_info', 'note') then
    raise exception 'Choose approve, reject, or request more information.';
  end if;
  select lower(email) into partner_email from auth.users where id = account;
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
        updated_at = now()
    where user_id = account;
    update public.profiles
    set verification_status = decision
    where id = account;
    if decision = 'approved' then
      perform public.apply_partner_approval(account);
    end if;
    subject := case decision
      when 'approved' then 'Your SettlingIN partner application is approved'
      when 'rejected' then 'Your SettlingIN partner application was not approved'
      else 'SettlingIN needs more information'
    end;
    body := case decision
      when 'approved' then 'Your application is approved. Your documents are saved on your profile, and the partner dashboard is now open.'
      when 'rejected' then 'Your application was not approved. ' || left(coalesce(note, ''), 500) || ' You can update your documents and submit again.'
      else 'We need more information before a decision. ' || left(coalesce(note, ''), 500)
    end;
    insert into public.account_notices (account_id, channel, subject, body)
    values (account, 'in_app', subject, body);
  end if;
  insert into public.admin_audit (admin_name, action, target, account_id, next_value, status)
  values (reviewer, 'review-partner', decision, account, left(coalesce(note, ''), 500), 'ok');
  return coalesce(partner_email, '');
end;
$$;

revoke all on function public.apply_partner_approval(uuid) from public, anon, authenticated;
revoke all on function public.keep_partner_files(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.keep_partner_file(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.partner_file_label(text) from public, anon, authenticated;

drop policy if exists "Admin manages profile photos" on storage.objects;
create policy "Admin manages profile photos" on storage.objects
  for all to authenticated
  using (bucket_id = 'profile-photos' and public.is_dashboard_admin())
  with check (bucket_id = 'profile-photos' and public.is_dashboard_admin());

do $$
declare
  approved_id uuid;
begin
  for approved_id in select user_id from public.partner_applications where status = 'approved'
  loop
    perform public.apply_partner_approval(approved_id);
  end loop;
end;
$$;
