-- Wayfinder Phase 1: disruption records and conservative impact assessments.
-- Additive only. All records remain scoped to the existing trip workspace.

create table public.trip_disruptions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  related_item_id uuid,
  related_booking_id uuid,
  category text not null check (category in ('delay','cancellation','missed_connection','traveller_late','service_change','access_issue','other')),
  status text not null default 'reported' check (status in ('reported','assessing','needs_action','monitoring','resolved','dismissed')),
  source_type text not null default 'traveller' check (source_type in ('traveller','collaborator','provider','staff')),
  source_name text check (source_name is null or char_length(source_name) <= 160),
  verification_status text not null default 'unverified' check (verification_status in ('unverified','corroborated','provider_verified')),
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  reported_at timestamptz not null default now(),
  occurred_at timestamptz,
  summary text not null check (char_length(summary) between 3 and 500),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_by uuid not null references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, trip_id),
  foreign key (related_item_id, trip_id)
    references public.trip_items(id, trip_id) on delete set null (related_item_id),
  foreign key (related_booking_id, trip_id)
    references public.trip_bookings(id, trip_id) on delete set null (related_booking_id)
);

create table public.trip_disruption_impacts (
  id uuid primary key default gen_random_uuid(),
  disruption_id uuid not null,
  trip_id uuid not null references public.trips(id) on delete cascade,
  affected_item_id uuid,
  affected_booking_id uuid,
  impact_type text not null check (impact_type in ('timing_conflict','missed_connection_risk','booking_status_unknown','activity_at_risk','accommodation_at_risk','manual_review')),
  impact_level text not null check (impact_level in ('informational','warning','high','critical')),
  confidence text not null check (confidence in ('confirmed','likely','possible','unknown')),
  explanation text not null check (char_length(explanation) between 3 and 1000),
  evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence) = 'object'),
  created_at timestamptz not null default now(),
  foreign key (disruption_id, trip_id)
    references public.trip_disruptions(id, trip_id) on delete cascade,
  foreign key (affected_item_id, trip_id)
    references public.trip_items(id, trip_id) on delete set null (affected_item_id),
  foreign key (affected_booking_id, trip_id)
    references public.trip_bookings(id, trip_id) on delete set null (affected_booking_id)
);

create table public.trip_disruption_activity (
  id uuid primary key default gen_random_uuid(),
  disruption_id uuid not null,
  trip_id uuid not null references public.trips(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('reported','edited','assessed','resolved','dismissed')),
  from_status text,
  to_status text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  foreign key (disruption_id, trip_id)
    references public.trip_disruptions(id, trip_id) on delete cascade
);

create index trip_disruptions_trip_status_reported_idx
  on public.trip_disruptions(trip_id, status, reported_at desc);
create index trip_disruptions_related_booking_idx
  on public.trip_disruptions(related_booking_id) where related_booking_id is not null;
create index trip_disruptions_related_item_idx
  on public.trip_disruptions(related_item_id) where related_item_id is not null;
create index trip_disruption_impacts_trip_disruption_idx
  on public.trip_disruption_impacts(trip_id, disruption_id);
create index trip_disruption_activity_trip_created_idx
  on public.trip_disruption_activity(trip_id, created_at desc);

create trigger trip_disruptions_updated_at
  before update on public.trip_disruptions
  for each row execute procedure public.set_trip_workspace_updated_at();

alter table public.trip_disruptions enable row level security;
alter table public.trip_disruption_impacts enable row level security;
alter table public.trip_disruption_activity enable row level security;

revoke all on public.trip_disruptions, public.trip_disruption_impacts, public.trip_disruption_activity from anon, authenticated;
grant select, insert, update on public.trip_disruptions to authenticated;
grant select, insert, delete on public.trip_disruption_impacts to authenticated;
grant select, insert on public.trip_disruption_activity to authenticated;

create policy "Trip members can read disruptions" on public.trip_disruptions
for select to authenticated using (public.is_trip_member(trip_id));
create policy "Trip editors can report disruptions" on public.trip_disruptions
for insert to authenticated with check (
  public.can_edit_trip(trip_id) and created_by = (select auth.uid())
  and source_type in ('traveller','collaborator')
  and verification_status = 'unverified'
);
create policy "Trip editors can update disruptions" on public.trip_disruptions
for update to authenticated using (
  public.can_edit_trip(trip_id)
  and source_type in ('traveller','collaborator')
  and verification_status = 'unverified'
)
with check (
  public.can_edit_trip(trip_id)
  and source_type in ('traveller','collaborator')
  and verification_status = 'unverified'
);

create policy "Trip members can read disruption impacts" on public.trip_disruption_impacts
for select to authenticated using (public.is_trip_member(trip_id));
create policy "Trip editors can write disruption impacts" on public.trip_disruption_impacts
for insert to authenticated with check (public.can_edit_trip(trip_id));
create policy "Trip editors can replace disruption impacts" on public.trip_disruption_impacts
for delete to authenticated using (public.can_edit_trip(trip_id));

create policy "Trip members can read disruption activity" on public.trip_disruption_activity
for select to authenticated using (public.is_trip_member(trip_id));
create policy "Trip editors can append disruption activity" on public.trip_disruption_activity
for insert to authenticated with check (
  public.can_edit_trip(trip_id) and actor_user_id = (select auth.uid())
);

-- Activity is intentionally append-only: no UPDATE or DELETE grants/policies.
