create table if not exists public.assistant_threads (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New conversation',
  messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists assistant_threads_user_idx on public.assistant_threads (user_id, updated_at desc);

alter table public.assistant_threads enable row level security;

drop policy if exists "Read own assistant threads" on public.assistant_threads;
drop policy if exists "Insert own assistant threads" on public.assistant_threads;
drop policy if exists "Update own assistant threads" on public.assistant_threads;
drop policy if exists "Delete own assistant threads" on public.assistant_threads;

create policy "Read own assistant threads" on public.assistant_threads for select using (auth.uid() = user_id);
create policy "Insert own assistant threads" on public.assistant_threads for insert with check (auth.uid() = user_id);
create policy "Update own assistant threads" on public.assistant_threads for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Delete own assistant threads" on public.assistant_threads for delete using (auth.uid() = user_id);

create table if not exists public.assistant_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  thread_id text not null default '',
  message_id text not null default '',
  rating text not null check (rating in ('up', 'down')),
  created_at timestamptz not null default now()
);

alter table public.assistant_feedback enable row level security;

drop policy if exists "Insert own assistant feedback" on public.assistant_feedback;
drop policy if exists "Read own assistant feedback" on public.assistant_feedback;

create policy "Insert own assistant feedback" on public.assistant_feedback for insert with check (auth.uid() = user_id);
create policy "Read own assistant feedback" on public.assistant_feedback for select using (auth.uid() = user_id);
