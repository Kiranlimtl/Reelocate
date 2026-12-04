-- M1 schema: places, reels, reel_places + RLS, radius query, queue claim. See openspec/changes/m1-backend-pipeline/design.md.
create extension if not exists postgis with schema extensions;

create table public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  google_place_id text not null,
  name text not null,
  address text,
  location extensions.geography(Point, 4326) not null,
  category text,
  rating numeric,
  visited boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, google_place_id)
);
create index places_location_idx on public.places using gist (location);

create table public.reels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  url text not null,
  caption text,
  author text,
  ig_location_tag text,
  scrape_method text,
  scraped_at timestamptz,
  status text not null default 'queued'
    check (status in ('queued', 'processing', 'saved', 'needs_review', 'failed')),
  fail_reason text check (fail_reason in ('scrape_failed', 'no_place_found', 'pipeline_error', 'llm_invalid')),
  fail_detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, url),
  check (status <> 'failed' or fail_reason is not null)
);
create index reels_queue_idx on public.reels (status, created_at);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger reels_touch before update on public.reels
  for each row execute function public.touch_updated_at();

create table public.reel_places (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid not null references public.reels on delete cascade,
  place_id uuid references public.places on delete cascade,
  extracted_name text not null,
  address_hint text,
  city text,
  country text,
  confidence numeric check (confidence between 0 and 1),
  reason text,
  source text not null check (source in ('ig_tag', 'llm', 'manual')),
  confirmed boolean not null default false,
  matches jsonb,
  created_at timestamptz not null default now(),
  unique (reel_id, place_id),
  check (not confirmed or place_id is not null)
);
create index reel_places_place_idx on public.reel_places (place_id);

-- RLS (design decision 9)
alter table public.places enable row level security;
alter table public.reels enable row level security;
alter table public.reel_places enable row level security;

create policy own_places on public.places for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_reels on public.reels for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- ponytail: select only; the pipeline (service role) is the only writer until m3-review-inbox
create policy own_reel_places on public.reel_places for select to authenticated
  using (exists (select 1 from public.reels r where r.id = reel_id and r.user_id = auth.uid()));

-- Radius query (design decision 10). Invoker + explicit auth.uid() filter.
create function public.places_within(lat float8, lng float8, radius_m float8)
returns table (
  id uuid, google_place_id text, name text, address text, latitude float8, longitude float8,
  category text, rating numeric, visited boolean, created_at timestamptz, distance_m float8
)
language sql stable security invoker set search_path = public, extensions as $$
  select p.id, p.google_place_id, p.name, p.address,
         st_y(p.location::geometry), st_x(p.location::geometry),
         p.category, p.rating, p.visited, p.created_at,
         st_distance(p.location, st_makepoint(places_within.lng, places_within.lat)::geography)
  from public.places p
  where p.user_id = auth.uid()
    and st_dwithin(p.location, st_makepoint(places_within.lng, places_within.lat)::geography, places_within.radius_m)
  order by 11;
$$;

-- Queue claim (design decision 4). Service role only.
create function public.claim_reels(n int) returns setof public.reels
language plpgsql security definer set search_path = public as $$
begin
  update public.reels set status = 'queued'
    where status = 'processing' and updated_at < now() - interval '10 minutes';
  return query
    update public.reels set status = 'processing'
    where id in (
      select r.id from public.reels r where r.status = 'queued'
      order by r.created_at limit n for update skip locked
    )
    returning *;
end $$;
revoke execute on function public.claim_reels(int) from public, anon, authenticated;
grant execute on function public.claim_reels(int) to service_role;
