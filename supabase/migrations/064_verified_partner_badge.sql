alter table public.profiles
  add column if not exists partner_verified boolean not null default false,
  add column if not exists partner_verified_at timestamptz,
  add column if not exists partner_verified_by text not null default '';

create or replace function public.protect_partner_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sql_admin boolean := session_user in ('postgres', 'supabase_admin')
    and coalesce(nullif(current_setting('role', true), ''), 'none') in ('none', 'postgres', 'supabase_admin');
begin
  if tg_op = 'INSERT' then
    if new.partner_verified or new.partner_verified_at is not null or coalesce(new.partner_verified_by, '') <> '' then
      if not sql_admin and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and not public.is_dashboard_admin() then
        new.partner_verified := false;
        new.partner_verified_at := null;
        new.partner_verified_by := '';
      end if;
    end if;
    return new;
  end if;

  if new.partner_verified is distinct from old.partner_verified
     or new.partner_verified_at is distinct from old.partner_verified_at
     or new.partner_verified_by is distinct from old.partner_verified_by then
    if sql_admin or coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.is_dashboard_admin() then
      return new;
    end if;
    raise exception 'Only an administrator can change Verified Partner status.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_partner_verified on public.profiles;
create trigger protect_partner_verified
before insert or update on public.profiles
for each row execute function public.protect_partner_verified();

create or replace function public.set_partner_verified(partner uuid, verified boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  profile public.profiles%rowtype;
  admin_email text := '';
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an administrator can change Verified Partner status.';
  end if;
  select * into profile from public.profiles where id = partner;
  if profile.id is null or profile.account_type is distinct from 'partner' then
    raise exception 'That partner could not be found.';
  end if;
  if verified and profile.verification_status is distinct from 'approved' then
    raise exception 'Approve the partner checks before granting the Verified Partner badge.';
  end if;
  select lower(account.email) into admin_email from auth.users as account where account.id = auth.uid();
  update public.profiles
    set partner_verified = verified,
        partner_verified_at = case when verified then now() else null end,
        partner_verified_by = case when verified then coalesce(admin_email, '') else '' end
    where id = partner
    returning * into profile;
  return jsonb_build_object(
    'partnerId', profile.id::text,
    'verified', profile.partner_verified,
    'verifiedAt', profile.partner_verified_at,
    'verifiedBy', profile.partner_verified_by
  );
end;
$$;

create or replace function public.partner_badge(partner uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'verified', coalesce(profile.partner_verified, false),
    'make', coalesce(application.payload #>> '{driver,make}', ''),
    'model', coalesce(application.payload #>> '{driver,model}', '')
  )
  from public.profiles as profile
  left join public.partner_applications as application on application.user_id = profile.id
  where profile.id = partner;
$$;

revoke all on function public.set_partner_verified(uuid, boolean) from public, anon;
grant execute on function public.set_partner_verified(uuid, boolean) to authenticated, service_role;
revoke all on function public.partner_badge(uuid) from public;
grant execute on function public.partner_badge(uuid) to anon, authenticated, service_role;

create or replace function public.driver_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  profile public.profiles%rowtype;
  application jsonb := '{}'::jsonb;
  category text := '';
  person text;
  phone text;
  photo text;
  car text;
  colour text;
  plate text;
  make text;
  model text;
begin
  if uid is null then
    return null;
  end if;
  select * into profile from public.profiles where id = uid;
  if profile.id is null or profile.account_type is distinct from 'partner' or profile.verification_status is distinct from 'approved' then
    return null;
  end if;
  select coalesce(partner_applications.category, ''), coalesce(payload, '{}'::jsonb)
    into category, application
  from public.partner_applications where user_id = uid;
  if not found then
    category := '';
    application := '{}'::jsonb;
  end if;
  if profile.partner_role not in ('airport_driver', 'driving_instructor', 'Drivers', 'Driver')
     and category not in ('airport_driver', 'driving_instructor')
     and coalesce(application->>'category', '') not in ('airport_driver', 'driving_instructor') then
    return null;
  end if;
  person := trim(concat_ws(' ', nullif(profile.first_name, ''), nullif(profile.last_name, '')));
  if person = '' then
    person := trim(concat_ws(' ', nullif(application #>> '{personal,firstName}', ''), nullif(application #>> '{personal,lastName}', '')));
  end if;
  phone := coalesce(nullif(profile.phone, ''), nullif(application #>> '{personal,phone}', ''), '');
  photo := coalesce(nullif(application #>> '{identity,selfie,path}', ''), '');
  car := coalesce(nullif(application #>> '{driver,photos,front,path}', ''), '');
  colour := coalesce(nullif(application #>> '{driver,colour}', ''), '');
  plate := coalesce(nullif(application #>> '{driver,plate}', ''), '');
  make := coalesce(nullif(application #>> '{driver,make}', ''), '');
  model := trim(concat_ws(' ', nullif(make, ''), nullif(application #>> '{driver,model}', '')));
  return jsonb_build_object(
    'partnerId', uid::text,
    'name', coalesce(nullif(person, ''), 'Driver'),
    'phone', phone,
    'photoPath', photo,
    'carPhotoPath', car,
    'photoUrl', case when coalesce(profile.avatar_url, '') like 'http%' then profile.avatar_url else '' end,
    'carPhotoUrl', '',
    'colour', colour,
    'registration', plate,
    'make', make,
    'vehicleModel', coalesce(nullif(application #>> '{driver,model}', ''), ''),
    'model', coalesce(nullif(model, ''), 'Car'),
    'rating', 5,
    'initials', upper(left(coalesce(nullif(person, ''), 'D'), 1)),
    'etaMinutes', 15,
    'verified', coalesce(profile.partner_verified, false)
  );
end;
$$;

create or replace function public.admin_pickup_drivers()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only an administrator can list pickup drivers.';
  end if;
  return coalesce((
    select jsonb_agg(driver order by driver->>'name')
    from (
      select jsonb_build_object(
        'partnerId', profile.id::text,
        'name', coalesce(nullif(trim(concat_ws(' ', nullif(profile.first_name, ''), nullif(profile.last_name, ''))), ''), nullif(trim(concat_ws(' ', application.payload #>> '{personal,firstName}', application.payload #>> '{personal,lastName}')), ''), 'Driver'),
        'phone', coalesce(nullif(profile.phone, ''), application.payload #>> '{personal,phone}', ''),
        'email', coalesce(application.payload #>> '{personal,email}', ''),
        'sms', coalesce(profile.partner_sms, false),
        'online', coalesce(profile.partner_online, false),
        'city', coalesce(nullif(profile.city, ''), application.payload #>> '{personal,city}', ''),
        'avatarUrl', coalesce(profile.avatar_url, ''),
        'photoPath', coalesce(nullif(application.payload #>> '{identity,selfie,path}', ''), application.payload #>> '{driver,photos,front,path}', ''),
        'make', coalesce(application.payload #>> '{driver,make}', ''),
        'model', coalesce(application.payload #>> '{driver,model}', ''),
        'plate', coalesce(application.payload #>> '{driver,plate}', ''),
        'seats', coalesce(application.payload #>> '{driver,seats}', ''),
        'verified', coalesce(profile.partner_verified, false),
        'verifiedAt', profile.partner_verified_at,
        'verifiedBy', coalesce(profile.partner_verified_by, ''),
        'checksApproved', profile.verification_status = 'approved',
        'rating', coalesce((
          select round(avg(review.rating)::numeric, 1)
          from public.pickup_trip_reviews as review
          where review.driver_id = profile.id
        ), 5),
        'lat', (
          select location.latitude
          from public.pickup_trip_locations as location
          where location.driver_id = profile.id
          order by location.recorded_at desc
          limit 1
        ),
        'lng', (
          select location.longitude
          from public.pickup_trip_locations as location
          where location.driver_id = profile.id
          order by location.recorded_at desc
          limit 1
        )
      ) as driver
      from public.profiles as profile
      left join public.partner_applications as application on application.user_id = profile.id
      where profile.account_type = 'partner'
        and profile.verification_status = 'approved'
        and (
          lower(coalesce(profile.partner_role, '')) like '%driver%'
          or lower(coalesce(profile.partner_role, '')) like '%pickup%'
          or lower(coalesce(application.category, '')) like '%driver%'
        )
    ) as drivers
  ), '[]'::jsonb);
end;
$$;
