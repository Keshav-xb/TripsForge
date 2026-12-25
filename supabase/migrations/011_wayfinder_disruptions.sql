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
grant select on public.trip_disruptions to authenticated;
grant select on public.trip_disruption_impacts to authenticated;
grant select on public.trip_disruption_activity to authenticated;

create policy "Trip members can read disruptions" on public.trip_disruptions
for select to authenticated using (public.is_trip_member(trip_id));
-- Mutations are exposed only through the audited report RPC below.
-- Direct table INSERT/UPDATE/DELETE grants are intentionally absent.

create policy "Trip members can read disruption impacts" on public.trip_disruption_impacts
for select to authenticated using (public.is_trip_member(trip_id));
create policy "Trip members can read disruption activity" on public.trip_disruption_activity
for select to authenticated using (public.is_trip_member(trip_id));
-- Activity and impact mutations are performed only by the audited report RPC.
-- They are intentionally append-only from the authenticated client perspective.

-- Atomically create a traveller report, its calculated impacts, and audit events.
-- SECURITY DEFINER is required because authenticated clients have read-only
-- table grants. The function explicitly checks auth.uid() and trip edit access.
create or replace function public.report_trip_disruption(
  p_trip_id uuid,
  p_category text,
  p_summary text,
  p_related_item_id uuid,
  p_related_booking_id uuid,
  p_occurred_at timestamptz,
  p_details jsonb,
  p_impacts jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_disruption_id uuid;
  v_impact jsonb;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.can_edit_trip(p_trip_id) then
    raise exception 'trip_edit_permission_required' using errcode = '42501';
  end if;
  if p_category not in ('delay','cancellation','missed_connection','traveller_late','service_change','access_issue','other')
    or p_summary is null or char_length(p_summary) not between 3 and 500
    or jsonb_typeof(coalesce(p_details, '{}'::jsonb)) <> 'object'
    or octet_length(coalesce(p_details, '{}'::jsonb)::text) > 16384
    or jsonb_typeof(coalesce(p_impacts, '[]'::jsonb)) <> 'array'
    or jsonb_array_length(coalesce(p_impacts, '[]'::jsonb)) > 100 then
    raise exception 'invalid_disruption_payload' using errcode = '22023';
  end if;

  insert into public.trip_disruptions (
    trip_id, related_item_id, related_booking_id, category, status,
    source_type, verification_status, severity, occurred_at, summary,
    details, created_by
  ) values (
    p_trip_id, p_related_item_id, p_related_booking_id, p_category, 'reported',
    'traveller', 'unverified', 'medium', p_occurred_at, p_summary,
    coalesce(p_details, '{}'::jsonb), v_user_id
  ) returning id into v_disruption_id;

  for v_impact in select value from jsonb_array_elements(coalesce(p_impacts, '[]'::jsonb))
  loop
    if jsonb_typeof(v_impact) <> 'object'
      or jsonb_typeof(coalesce(v_impact->'evidence', '{}'::jsonb)) <> 'object'
      or octet_length(v_impact::text) > 8192 then
      raise exception 'invalid_impact_payload' using errcode = '22023';
    end if;

    -- Safe UUID validation prevents raw 22P02 cast errors on malformed client payloads.
    if (nullif(v_impact->>'affectedItemId', '') is not null
        and (v_impact->>'affectedItemId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
      or (nullif(v_impact->>'affectedBookingId', '') is not null
        and (v_impact->>'affectedBookingId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
      raise exception 'invalid_impact_reference' using errcode = '22023';
    end if;

    -- Traveller-submitted RPCs can never claim provider verification, confirmed
    -- confidence, or critical severity. Force-stamp provenance server-side.
    if (v_impact->>'impactType') not in ('timing_conflict','missed_connection_risk','booking_status_unknown','activity_at_risk','accommodation_at_risk','manual_review')
      or (v_impact->>'impactLevel') not in ('informational','warning','high')
      or (v_impact->>'confidence') not in ('possible','unknown')
      or char_length(coalesce(v_impact->>'explanation', '')) not between 3 and 1000 then
      raise exception 'invalid_impact_values' using errcode = '22023';
    end if;

    insert into public.trip_disruption_impacts (
      disruption_id, trip_id, affected_item_id, affected_booking_id,
      impact_type, impact_level, confidence, explanation, evidence
    ) values (
      v_disruption_id,
      p_trip_id,
      nullif(v_impact->>'affectedItemId', '')::uuid,
      nullif(v_impact->>'affectedBookingId', '')::uuid,
      v_impact->>'impactType',
      case when v_impact->>'impactLevel' = 'high' and p_category <> 'cancellation'
        then 'warning' else v_impact->>'impactLevel' end,
      v_impact->>'confidence',
      v_impact->>'explanation',
      (coalesce(v_impact->'evidence', '{}'::jsonb) - 'verification' - 'source')
        || jsonb_build_object('source', 'traveller_report', 'verification', 'unverified')
    );
  end loop;

  insert into public.trip_disruption_activity (
    disruption_id, trip_id, actor_user_id, action, to_status, metadata
  ) values (
    v_disruption_id, p_trip_id, v_user_id, 'reported', 'reported',
    jsonb_build_object('category', p_category)
  );

  insert into public.trip_disruption_activity (
    disruption_id, trip_id, actor_user_id, action, metadata
  ) values (
    v_disruption_id, p_trip_id, v_user_id, 'assessed',
    jsonb_build_object('impact_count', jsonb_array_length(coalesce(p_impacts, '[]'::jsonb)))
  );

  return v_disruption_id;
end;
$$;

revoke all on function public.report_trip_disruption(uuid,text,text,uuid,uuid,timestamptz,jsonb,jsonb) from public, anon;
grant execute on function public.report_trip_disruption(uuid,text,text,uuid,uuid,timestamptz,jsonb,jsonb) to authenticated;
