-- Official UK places used by the accommodation location selectors.
-- Rows are loaded from the ONS Index of Place Names (July 2024), the
-- National Statistics Postcode Lookup (August 2024), and the ONS Major
-- Towns and Cities (December 2015) list. See scripts/build-uk-locations.py.

create table if not exists public.uk_locations (
  id bigint generated always as identity primary key,
  country text not null,
  region text not null default '',
  county text not null default '',
  city text not null,
  area text not null,
  postcode_district text not null,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uk_locations_place_key unique (city, area, postcode_district)
);

create index if not exists uk_locations_city_idx on public.uk_locations (city);
create index if not exists uk_locations_area_idx on public.uk_locations (area);
create index if not exists uk_locations_postcode_district_idx on public.uk_locations (postcode_district);
create index if not exists uk_locations_city_area_idx on public.uk_locations (city, area);
create index if not exists uk_locations_city_lower_idx on public.uk_locations (lower(city) text_pattern_ops);

alter table public.uk_locations enable row level security;

drop policy if exists "Locations are readable" on public.uk_locations;
create policy "Locations are readable" on public.uk_locations for select to anon, authenticated using (true);

create or replace function public.uk_cities(q text)
returns table (city text)
language sql
stable
security invoker
set search_path = public
as $$
  select l.city
  from public.uk_locations l
  where q is null or btrim(q) = '' or l.city ilike btrim(q) || '%'
  group by l.city
  order by case when q is null or btrim(q) = '' then count(*) else 0 end desc, l.city
  limit 20;
$$;

create or replace function public.uk_areas(city_name text, q text)
returns table (area text)
language sql
stable
security invoker
set search_path = public
as $$
  select l.area
  from public.uk_locations l
  where lower(l.city) = lower(btrim(city_name))
    and (q is null or btrim(q) = '' or l.area ilike '%' || btrim(q) || '%')
  group by l.area
  order by case when q is null or btrim(q) = '' then count(*) else 0 end desc, l.area
  limit 20;
$$;

create or replace function public.uk_postcode_districts(city_name text, area_name text, q text)
returns table (postcode_district text)
language sql
stable
security invoker
set search_path = public
as $$
  select l.postcode_district
  from public.uk_locations l
  where lower(l.city) = lower(btrim(city_name))
    and lower(l.area) = lower(btrim(area_name))
    and (q is null or btrim(q) = '' or l.postcode_district ilike upper(btrim(q)) || '%')
  group by l.postcode_district
  order by l.postcode_district
  limit 30;
$$;

create or replace function public.uk_location_search(q text)
returns table (city text, area text, postcode_district text)
language sql
stable
security invoker
set search_path = public
as $$
  select l.city, l.area, l.postcode_district
  from public.uk_locations l
  where char_length(btrim(q)) >= 2
    and (
      l.city ilike btrim(q) || '%'
      or l.area ilike '%' || btrim(q) || '%'
      or l.postcode_district ilike upper(btrim(q)) || '%'
    )
  order by
    case
      when lower(l.city) = lower(btrim(q)) then 0
      when l.city ilike btrim(q) || '%' then 1
      when lower(l.area) = lower(btrim(q)) then 2
      when l.area ilike btrim(q) || '%' then 3
      when l.postcode_district ilike upper(btrim(q)) || '%' then 4
      else 5
    end,
    l.city,
    l.area,
    l.postcode_district
  limit 20;
$$;

revoke all on function public.uk_cities(text) from public;
revoke all on function public.uk_areas(text, text) from public;
revoke all on function public.uk_postcode_districts(text, text, text) from public;
revoke all on function public.uk_location_search(text) from public;
grant execute on function public.uk_cities(text) to anon, authenticated, service_role;
grant execute on function public.uk_areas(text, text) to anon, authenticated, service_role;
grant execute on function public.uk_postcode_districts(text, text, text) to anon, authenticated, service_role;
grant execute on function public.uk_location_search(text) to anon, authenticated, service_role;

alter table public.accommodation_requests
  add column if not exists postcode_district text not null default '';
