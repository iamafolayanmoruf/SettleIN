drop function if exists public.admin_read_service_requests(text, text);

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
        when filter = 'closed' then request.status = 'closed'
        when filter = '' then request.status <> 'closed'
        else request.kind = filter and request.status <> 'closed'
      end
      order by request.created_at desc
      limit 200
    ) as item
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_read_service_requests(text, text, boolean) from public, anon, authenticated;
grant execute on function public.admin_read_service_requests(text, text, boolean) to anon, authenticated;
