-- TripsForge Hotel Engine (Lean $0-Fixed-Cost Stack)
-- Tables: hotels, hotel_source_fetches, hotel_rate_snapshots, hotel_reviews, affiliate_clicks, checkout_waitlist
-- Strictly RLS-enabled on all tables. Public reads on verified records only; server-side writes via service role.

create table if not exists public.hotels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  city text not null,
  country text not null,
  address text,
  latitude double precision,
  longitude double precision,
  official_website_url text,
  nuitee_hotel_id text unique,
  travelpayouts_hotel_id text unique,
  booking_hotel_url text,
  agoda_hotel_url text,
  expedia_hotel_url text,
  rating_value numeric(3, 2),
  rating_count integer,
  phone text,
  check_in_time text,
  check_out_time text,
  amenities jsonb not null default '[]'::jsonb,
  photos jsonb not null default '[]'::jsonb,
  nearby_places jsonb not null default '[]'::jsonb,
  metadata_source_url text,
  metadata_fetched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_hotels_city on public.hotels (lower(city));
create index if not exists idx_hotels_slug on public.hotels (slug);
create index if not exists idx_hotels_updated_at on public.hotels (updated_at desc);

create or replace function public.set_hotels_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_hotels_updated_at on public.hotels;
create trigger trg_hotels_updated_at
  before update on public.hotels
  for each row
  execute function public.set_hotels_updated_at();

create table if not exists public.hotel_source_fetches (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  provider text not null check (provider in ('nuitee', 'travelpayouts', 'official_site')),
  source_url text,
  status text not null check (status in ('ok', 'empty', 'error', 'blocked_robots')),
  http_status integer,
  error_message text,
  fetched_at timestamptz not null default now()
);

create index if not exists idx_hotel_source_fetches_hotel_fetched
  on public.hotel_source_fetches (hotel_id, fetched_at desc);

create table if not exists public.hotel_rate_snapshots (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  provider text not null check (provider in ('nuitee', 'travelpayouts', 'agoda', 'booking', 'expedia')),
  room_name text not null,
  board_basis text,
  refundable boolean,
  check_in date not null,
  check_out date not null,
  guests integer not null check (guests >= 1 and guests <= 16),
  currency text not null default 'INR',
  base_price numeric(12, 2),
  taxes_and_fees numeric(12, 2),
  total_price numeric(12, 2) not null check (total_price > 0),
  deep_link_url text,
  is_verified boolean not null default true,
  fetched_at timestamptz not null default now(),
  check (check_out > check_in)
);

create index if not exists idx_hotel_rate_snapshots_lookup
  on public.hotel_rate_snapshots (hotel_id, check_in, check_out, guests, fetched_at desc);

create table if not exists public.hotel_reviews (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  source_platform text not null check (source_platform in ('tripsforge', 'google', 'tripadvisor', 'booking')),
  external_review_id text not null,
  author_name text not null,
  author_avatar_url text,
  rating integer not null check (rating >= 1 and rating <= 5),
  title text,
  body text not null,
  traveler_type text,
  published_at timestamptz,
  source_url text,
  helpful_count integer not null default 0,
  is_verified boolean not null default false,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (hotel_id, source_platform, external_review_id)
);

create index if not exists idx_hotel_reviews_hotel_published
  on public.hotel_reviews (hotel_id, published_at desc nulls last);

create table if not exists public.affiliate_clicks (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid references public.hotels(id) on delete set null,
  provider text not null,
  check_in date,
  check_out date,
  guests integer,
  room_name text,
  quoted_total numeric(12, 2),
  currency text,
  destination_url text not null,
  referrer text,
  user_agent text,
  clicked_at timestamptz not null default now()
);

create index if not exists idx_affiliate_clicks_hotel_clicked
  on public.affiliate_clicks (hotel_id, clicked_at desc);

create table if not exists public.checkout_waitlist (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  email text not null,
  check_in date,
  check_out date,
  guests integer check (guests is null or (guests >= 1 and guests <= 16)),
  created_at timestamptz not null default now(),
  unique (email, hotel_id)
);

create index if not exists idx_checkout_waitlist_hotel_created
  on public.checkout_waitlist (hotel_id, created_at desc);

-- Enable Row Level Security on every table
alter table public.hotels enable row level security;
alter table public.hotel_source_fetches enable row level security;
alter table public.hotel_rate_snapshots enable row level security;
alter table public.hotel_reviews enable row level security;
alter table public.affiliate_clicks enable row level security;
alter table public.checkout_waitlist enable row level security;

-- Public read policies (verified/catalog data only)
drop policy if exists "hotels_public_select" on public.hotels;
create policy "hotels_public_select"
  on public.hotels for select
  using (true);

drop policy if exists "hotel_rate_snapshots_public_select_verified" on public.hotel_rate_snapshots;
create policy "hotel_rate_snapshots_public_select_verified"
  on public.hotel_rate_snapshots for select
  using (is_verified = true);

drop policy if exists "hotel_reviews_public_select" on public.hotel_reviews;
create policy "hotel_reviews_public_select"
  on public.hotel_reviews for select
  using (true);

-- Public waitlist signup (anonymous or signed-in)
drop policy if exists "checkout_waitlist_public_insert" on public.checkout_waitlist;
create policy "checkout_waitlist_public_insert"
  on public.checkout_waitlist for insert
  with check (
    length(trim(email)) >= 5
    and email like '%@%.%'
  );

-- Explicit server-only write tables have no anon/authenticated insert/update/delete policies:
-- hotel_source_fetches, affiliate_clicks, hotels, hotel_rate_snapshots, hotel_reviews
-- are mutated exclusively via SUPABASE_SERVICE_ROLE_KEY on the server.
