create or replace function public.admin_read_service_requests(filter text default '', token text default '', include_messages boolean default true)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_dashboard_admin() and not public.admin_token_matches(token) then
    return null;
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(item) order by item.created_at desc)
    from (
      select
        request.id,
        request.user_id,
        request.email,
        request.full_name,
        request.kind,
        request.title,
        request.summary,
        request.status,
        request.admin_reply,
        request.replied_at,
        request.closed_at,
        request.created_at,
        request.details,
        request.assignee,
        request.completion_summary,
        request.history,
        case when include_messages then coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', message.id,
            'author_role', message.author_role,
            'author_name', message.author_name,
            'body', message.body,
            'created_at', message.created_at
          ) order by message.created_at)
          from public.request_messages as message
          where message.request_id = request.id
        ), '[]'::jsonb) else '[]'::jsonb end as messages
      from public.service_requests as request
      where case
        when filter = 'closed' then request.status in ('closed', 'completed', 'cancelled')
        when filter = 'pickup' then request.kind = 'pickup' and request.status is distinct from 'cancelled'
        when filter = '' then request.status not in ('closed', 'completed', 'cancelled')
        else request.kind = filter and request.status not in ('closed', 'completed', 'cancelled')
      end
      order by request.created_at desc
      limit 200
    ) as item
  ), '[]'::jsonb);
end;
$$;
