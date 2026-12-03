-- pgcrypto lives in the extensions schema. The bank save called
-- pgp_sym_encrypt(text, text, unknown) on the public search path, so Continue
-- after bank details failed. Qualify the extension functions and type the options.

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

revoke all on function public.save_partner_bank(text, text, text, text) from public;
revoke all on function public.read_partner_bank(uuid) from public;
grant execute on function public.save_partner_bank(text, text, text, text) to authenticated;
grant execute on function public.read_partner_bank(uuid) to authenticated;
