create or replace function public.choose_driving_instructor(request_id text, instructor_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  request public.service_requests%rowtype;
  instructor jsonb;
  list jsonb;
  chosen text := left(trim(coalesce(instructor_id, '')), 80);
begin
  if auth.uid() is null then
    raise exception 'Sign in before choosing an instructor.';
  end if;
  if chosen = '' then
    raise exception 'Choose an instructor.';
  end if;
  select * into request
  from public.service_requests
  where id = request_id
    and user_id = auth.uid()
    and kind = 'driving'
  for update;
  if request.id is null then
    raise exception 'That driving lesson request could not be found.';
  end if;
  if request.status in ('completed', 'closed', 'cancelled') then
    raise exception 'This request is already finished.';
  end if;
  begin
    list := coalesce(request.details ->> 'instructors', '[]')::jsonb;
  exception when others then
    raise exception 'That instructor is not on this request.';
  end;
  if jsonb_typeof(list) <> 'array' then
    raise exception 'That instructor is not on this request.';
  end if;
  select item into instructor
  from jsonb_array_elements(list) as item
  where item ->> 'id' = chosen
  limit 1;
  if instructor is null then
    raise exception 'That instructor is not on this request.';
  end if;
  update public.service_requests
  set status = 'in_progress',
      details = details || jsonb_build_object(
        'chosenInstructorId', chosen,
        'chosenInstructorName', left(coalesce(instructor ->> 'name', ''), 120)
      ),
      replied_at = coalesce(replied_at, now())
  where id = request.id;
  perform public.notify_admins(
    'driving',
    left('Instructor chosen by ' || coalesce(nullif(request.full_name, ''), request.email), 160),
    left(coalesce(instructor ->> 'name', 'An instructor') || ' was chosen for ' || request.email || '.', 500),
    '/admin/driving',
    request.id
  );
end;
$$;

revoke all on function public.choose_driving_instructor(text, text) from public, anon, authenticated;
grant execute on function public.choose_driving_instructor(text, text) to authenticated;
