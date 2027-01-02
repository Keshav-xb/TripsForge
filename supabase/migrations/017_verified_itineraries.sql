-- Verified Editorial Itineraries & Destination Request Waitlist
-- Run after 016_hotel_engine.sql in the TripsForge Supabase project.

create table if not exists public.verified_itineraries (
  id uuid primary key default gen_random_uuid(),
  city text not null,
  city_slug text not null,
  country text not null,
  slug text not null,
  title text not null,
  short_title text,
  summary text not null,
  overview text not null,
  duration_days integer not null check (duration_days between 1 and 30),
  pace text not null default 'Moderate',
  budget_tier text not null check (budget_tier in ('budget', 'mid', 'luxury')),
  traveler_types jsonb not null default '[]'::jsonb,
  styles jsonb not null default '[]'::jsonb,
  best_season text,
  weather_summary text,
  hero_images jsonb not null default '[]'::jsonb,
  cost_breakdown jsonb not null default '{}'::jsonb,
  days jsonb not null default '[]'::jsonb,
  survival_tips jsonb not null default '[]'::jsonb,
  currency text not null default 'INR',
  avg_rating numeric(3,2),
  total_reviews integer,
  quality_score integer check (quality_score is null or quality_score between 0 and 100),
  verified_stops_count integer not null default 0,
  last_synced_at timestamptz not null default timezone('utc', now()),
  published boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (city_slug, slug)
);

create index if not exists verified_itineraries_city_idx
  on public.verified_itineraries (city_slug, published, duration_days);
create index if not exists verified_itineraries_quality_idx
  on public.verified_itineraries (published, quality_score desc nulls last, last_synced_at desc);

alter table public.verified_itineraries enable row level security;
revoke all on table public.verified_itineraries from anon, authenticated;
grant select on table public.verified_itineraries to anon, authenticated;

drop policy if exists "Published verified itineraries are publicly readable" on public.verified_itineraries;
create policy "Published verified itineraries are publicly readable"
  on public.verified_itineraries
  for select
  to anon, authenticated
  using (published = true);

-- Optional lightweight destination request table for empty-state submissions
create table if not exists public.itinerary_requests (
  id uuid primary key default gen_random_uuid(),
  destination text not null check (char_length(destination) between 2 and 120),
  email text,
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.itinerary_requests enable row level security;
revoke all on table public.itinerary_requests from anon, authenticated;
grant insert on table public.itinerary_requests to anon, authenticated;

drop policy if exists "Anyone can submit an itinerary request" on public.itinerary_requests;
create policy "Anyone can submit an itinerary request"
  on public.itinerary_requests
  for insert
  to anon, authenticated
  with check (char_length(destination) between 2 and 120);
