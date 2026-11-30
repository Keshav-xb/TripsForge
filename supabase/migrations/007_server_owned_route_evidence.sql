-- TripsForge migration 007: close client access to server-owned route evidence.
-- Apply after 006_global_route_catalogue.sql in the production Supabase project.
-- Provider locations and raw provider observations are accessed only by trusted
-- server code (service_role). They are not exposed through the browser API.

alter table public.travel_locations enable row level security;
alter table public.provider_observations enable row level security;

revoke all on table public.travel_locations from public, anon, authenticated;
revoke all on table public.provider_observations from public, anon, authenticated;

-- Route results are server-produced and immutable from client sessions.
-- Keep authenticated read access only, guarded by ownership of the parent request.
revoke all on table public.travel_route_results from public, anon, authenticated;
grant select on table public.travel_route_results to authenticated;

-- There are deliberately no client policies for travel_locations or
-- provider_observations. RLS plus revoked grants blocks browser access.
-- service_role can continue to perform trusted server-side operations.
