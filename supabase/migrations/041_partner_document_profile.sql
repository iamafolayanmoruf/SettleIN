-- Submitted partner files are copied onto the partner profile for Support Team review.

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
    when 'driver.privateHire' then 'Private hire vehicle licence'
    when 'driver.privateHireDriver' then 'Private hire driver licence'
    when 'driver.dbs' then 'DBS certificate'
    when 'driver.inspection' then 'Vehicle inspection certificate'
    when 'bank.statement' then 'Bank statement'
    when 'assistant.dbs' then 'DBS certificate'
    when 'accommodation.proofOfAddress' then 'Proof of address'
    when 'accommodation.companyRegistration' then 'Company registration'
    else 'Document'
  end;
$$;

create or replace function public.file_partner_document(account uuid, label text, path text, stored_name text)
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
      updated_at = now()
  where account_id = account and file_url = path;
  if not found then
    insert into public.account_documents (account_id, kind, file_name, file_url, status, review_note)
    values (
      account,
      left(label, 80),
      left(coalesce(nullif(stored_name, ''), label), 160),
      path,
      'pending',
      ''
    );
  end if;
end;
$$;

create or replace function public.file_partner_documents(account uuid, node jsonb, trail text)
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
    perform public.file_partner_document(account, public.partner_file_label(trail), node->>'path', node->>'fileName');
    return;
  end if;
  for key, child in select * from jsonb_each(node)
  loop
    if jsonb_typeof(child) = 'object' then
      perform public.file_partner_documents(account, child, case when trail = '' then key else trail || '.' || key end);
    end if;
  end loop;
end;
$$;

create or replace function public.sync_partner_documents(account uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  payload jsonb;
begin
  if auth.uid() is distinct from account and not public.is_dashboard_admin() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the partner or the Support Team can file these documents.';
  end if;
  select partner_applications.payload into payload
  from public.partner_applications
  where user_id = account;
  if payload is null then
    return;
  end if;
  perform public.file_partner_documents(account, payload, '');
end;
$$;

revoke all on function public.file_partner_document(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.file_partner_documents(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.sync_partner_documents(uuid) from public, anon;
grant execute on function public.sync_partner_documents(uuid) to authenticated;
