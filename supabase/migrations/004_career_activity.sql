create table if not exists public.career_activity (
  user_id uuid primary key references auth.users (id) on delete cascade,
  searches jsonb not null default '[]'::jsonb,
  saved jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.career_activity enable row level security;

drop policy if exists "Read own career activity" on public.career_activity;
drop policy if exists "Insert own career activity" on public.career_activity;
drop policy if exists "Update own career activity" on public.career_activity;

create policy "Read own career activity" on public.career_activity for select using (auth.uid() = user_id);
create policy "Insert own career activity" on public.career_activity for insert with check (auth.uid() = user_id);
create policy "Update own career activity" on public.career_activity for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
