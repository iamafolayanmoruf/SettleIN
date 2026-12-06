create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  full_name text := coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '');
  given_name text := coalesce(nullif(new.raw_user_meta_data->>'first_name', ''), nullif(new.raw_user_meta_data->>'given_name', ''), nullif(split_part(full_name, ' ', 1), ''), '');
  family_name text := coalesce(nullif(new.raw_user_meta_data->>'last_name', ''), nullif(new.raw_user_meta_data->>'family_name', ''), nullif(trim(substr(full_name, length(split_part(full_name, ' ', 1)) + 1)), ''), '');
begin
  insert into public.profiles (
    id, first_name, other_name, last_name, phone, country_iso, marketing, account_type, partner_role
  )
  values (
    new.id,
    given_name,
    coalesce(new.raw_user_meta_data->>'other_name', ''),
    family_name,
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(nullif(new.raw_user_meta_data->>'country_iso', ''), 'GB'),
    coalesce((new.raw_user_meta_data->>'marketing')::boolean, false),
    case when new.raw_user_meta_data->>'account_type' = 'partner' then 'partner' else 'individual' end,
    coalesce(new.raw_user_meta_data->>'partner_role', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
