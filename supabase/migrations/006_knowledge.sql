create table if not exists public.knowledge_guides (
  slug text primary key,
  document jsonb not null,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.knowledge_guides enable row level security;

drop policy if exists "Read published guides" on public.knowledge_guides;
create policy "Read published guides" on public.knowledge_guides for select using (published = true);

create table if not exists public.knowledge_events (
  id bigint generated always as identity primary key,
  guide_slug text not null default '',
  event text not null check (event in ('view', 'helpful', 'not_helpful', 'bookmark', 'complete', 'search', 'report')),
  detail text not null default '',
  created_at timestamptz not null default now()
);

alter table public.knowledge_events enable row level security;

drop policy if exists "Record knowledge events" on public.knowledge_events;
create policy "Record knowledge events" on public.knowledge_events for insert with check (
  event in ('view', 'helpful', 'not_helpful', 'bookmark', 'complete', 'search', 'report')
  and char_length(detail) <= 240
);
