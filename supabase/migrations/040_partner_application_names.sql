create or replace function public.admin_list_partner_applications()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_dashboard_admin() then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(item order by item->>'submittedAt' desc)
    from (
      select jsonb_build_object(
        'userId', application.user_id,
        'name', coalesce(
          nullif(trim(concat_ws(' ', nullif(profile.first_name, ''), nullif(profile.last_name, ''))), ''),
          nullif(trim(concat_ws(' ', nullif(application.payload #>> '{personal,firstName}', ''), nullif(application.payload #>> '{personal,lastName}', ''))), ''),
          'Partner'
        ),
        'category', application.category,
        'status', case when profile.account_status = 'suspended' then 'suspended' else application.status end,
        'submittedAt', application.submitted_at,
        'reviewedAt', application.reviewed_at,
        'reviewNote', application.review_note
      ) as item
      from public.partner_applications as application
      left join public.profiles as profile on profile.id = application.user_id
      where application.status in ('pending', 'submitted', 'more_info', 'approved', 'rejected')
         or profile.verification_status in ('pending', 'more_info', 'approved', 'rejected')
    ) as rows
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_list_partner_applications() from public, anon;
grant execute on function public.admin_list_partner_applications() to authenticated;
