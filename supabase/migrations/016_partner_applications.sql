create extension if not exists pgcrypto;

create table if not exists public.partner_crypto (
  id integer primary key,
  secret text not null
);

alter table public.partner_crypto enable row level security;

insert into public.partner_crypto (id, secret)
select 1, encode(gen_random_bytes(32), 'hex')
where not exists (select 1 from public.partner_crypto where id = 1);

create table if not exists public.partner_applications (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  category text not null default '',
  status text not null default 'draft',
  payload jsonb not null default '{}'::jsonb,
  bank_cipher text not null default '',
  review_note text not null default '',
  internal_note text not null default '',
  reviewed_by text not null default '',
  reviewed_at timestamptz,
  submitted_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.partner_applications enable row level security;

drop policy if exists "Read own partner application" on public.partner_applications;
drop policy if exists "Insert own partner application" on public.partner_applications;
drop policy if exists "Update own partner application" on public.partner_applications;
drop policy if exists "Dashboard admin" on public.partner_applications;
drop policy if exists "Read own notices" on public.account_notices;
drop policy if exists "Insert own notice" on public.account_notices;

create policy "Read own partner application" on public.partner_applications
  for select using (auth.uid() = user_id or public.is_dashboard_admin());
create policy "Insert own partner application" on public.partner_applications
  for insert with check (auth.uid() = user_id);
create policy "Update own partner application" on public.partner_applications
  for update using (auth.uid() = user_id or public.is_dashboard_admin())
  with check (auth.uid() = user_id or public.is_dashboard_admin());
create policy "Dashboard admin" on public.partner_applications
  for all using (public.is_dashboard_admin()) with check (public.is_dashboard_admin());

create policy "Read own notices" on public.account_notices
  for select using (auth.uid() = account_id or public.is_dashboard_admin());
create policy "Insert own notice" on public.account_notices
  for insert with check (auth.uid() = account_id);

update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
where id = 'driver-documents';

create or replace function public.strip_partner_secrets()
returns trigger
language plpgsql
as $$
begin
  new.payload := coalesce(new.payload, '{}'::jsonb)
    - 'accountNumber'
    - 'sortCode';
  if new.payload ? 'bank' then
    new.payload := jsonb_set(
      new.payload,
      '{bank}',
      (new.payload -> 'bank') - 'accountNumber' - 'sortCode'
    );
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists strip_partner_secrets on public.partner_applications;
create trigger strip_partner_secrets
  before insert or update on public.partner_applications
  for each row execute function public.strip_partner_secrets();

create or replace function public.save_partner_bank(bank_name text, holder text, account_number text, sort_code text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  uid uuid := auth.uid();
  secret text;
  plain text;
begin
  if uid is null then
    raise exception 'Sign in again to save bank details.';
  end if;
  if account_number !~ '^[0-9]{8}$' or sort_code !~ '^[0-9]{6}$' then
    raise exception 'Enter an 8-digit account number and a 6-digit sort code.';
  end if;
  select partner_crypto.secret into secret from public.partner_crypto where id = 1;
  plain := json_build_object(
    'bankName', left(coalesce(bank_name, ''), 80),
    'accountHolder', left(coalesce(holder, ''), 80),
    'accountNumber', account_number,
    'sortCode', sort_code
  )::text;
  insert into public.partner_applications (user_id, bank_cipher)
  values (uid, encode(extensions.pgp_sym_encrypt(plain, secret, 'compress-algo=1, cipher-algo=aes256'::text), 'base64'))
  on conflict (user_id) do update
  set bank_cipher = excluded.bank_cipher, updated_at = now();
end;
$$;

create or replace function public.read_partner_bank(account uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  uid uuid := auth.uid();
  secret text;
  cipher text;
begin
  if uid is null then
    return null;
  end if;
  if uid <> account and not public.is_dashboard_admin() then
    return null;
  end if;
  select bank_cipher into cipher from public.partner_applications where user_id = account;
  if cipher is null or cipher = '' then
    return null;
  end if;
  select partner_crypto.secret into secret from public.partner_crypto where id = 1;
  return extensions.pgp_sym_decrypt(decode(cipher, 'base64'), secret)::jsonb;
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
    subject := case decision
      when 'approved' then 'Your SettlingIN partner application is approved'
      when 'rejected' then 'Your SettlingIN partner application was not approved'
      else 'SettlingIN needs more information'
    end;
    body := case decision
      when 'approved' then 'Your application is approved. The partner dashboard is now open.'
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

revoke all on function public.save_partner_bank(text, text, text, text) from public;
revoke all on function public.read_partner_bank(uuid) from public;
revoke all on function public.review_partner_application(uuid, text, text) from public;
grant execute on function public.save_partner_bank(text, text, text, text) to authenticated;
grant execute on function public.read_partner_bank(uuid) to authenticated;
grant execute on function public.review_partner_application(uuid, text, text) to authenticated;
