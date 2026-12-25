alter table public.account_notices
  add column if not exists read_at timestamptz,
  add column if not exists category text not null default '',
  add column if not exists href text not null default '',
  add column if not exists kept boolean not null default false;

create index if not exists account_notices_account_created_idx
  on public.account_notices (account_id, created_at desc);

drop policy if exists "Update own notices" on public.account_notices;
drop policy if exists "Delete own notices" on public.account_notices;

create policy "Update own notices" on public.account_notices
  for update
  to authenticated
  using ((select auth.uid()) = account_id)
  with check ((select auth.uid()) = account_id);

create policy "Delete own notices" on public.account_notices
  for delete
  to authenticated
  using ((select auth.uid()) = account_id);

create or replace function public.protect_account_notice()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_dashboard_admin() then
    return new;
  end if;
  if new.account_id is distinct from old.account_id
     or new.channel is distinct from old.channel
     or new.subject is distinct from old.subject
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at
     or new.category is distinct from old.category
     or new.href is distinct from old.href then
    raise exception 'Only read status and keep can be changed.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_account_notice on public.account_notices;
create trigger protect_account_notice
  before update on public.account_notices
  for each row
  execute function public.protect_account_notice();

alter table public.account_notices replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.account_notices;
exception
  when duplicate_object then null;
end $$;
