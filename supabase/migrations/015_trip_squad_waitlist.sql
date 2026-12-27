-- Early demand waitlist signal for Verified Trip Squads (2-4 matched travelers per route).
-- Insert-only for anonymous visitors so waitlist emails can never be enumerated.

create table if not exists public.trip_squad_waitlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  origin text not null check (char_length(trim(origin)) between 2 and 160),
  destination text not null check (char_length(trim(destination)) between 2 and 160),
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  travellers integer not null default 1 check (travellers between 1 and 30),
  email text check (email is null or char_length(trim(email)) between 5 and 200),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists trip_squad_waitlist_route_idx
  on public.trip_squad_waitlist (destination, start_date);

alter table public.trip_squad_waitlist enable row level security;
revoke all on table public.trip_squad_waitlist from public, anon, authenticated;
grant insert on table public.trip_squad_waitlist to anon, authenticated;
grant select on table public.trip_squad_waitlist to authenticated;

create policy "Anyone can submit trip squad waitlist interest"
  on public.trip_squad_waitlist
  for insert
  to anon, authenticated
  with check (user_id is null or (select auth.uid()) = user_id);

create policy "Users can view their own trip squad waitlist entries"
  on public.trip_squad_waitlist
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
