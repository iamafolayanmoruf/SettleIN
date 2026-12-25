revoke all on public.assistant_profiles from anon, authenticated;
revoke all on public.assistant_bookings from anon, authenticated;

grant select (
  partner_id, display_name, photo_url, bio, years_experience, cities, areas,
  hourly_pence, verified, active, rating_sum, rating_count, updated_at
) on public.assistant_profiles to authenticated;
grant insert, update on public.assistant_profiles to authenticated;
grant select, insert, update on public.assistant_bookings to authenticated;
