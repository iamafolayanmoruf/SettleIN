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

revoke all on function public.admin_pickup_drivers() from public, anon;
grant execute on function public.admin_pickup_drivers() to authenticated, service_role;
