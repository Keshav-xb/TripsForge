-- Wayfinder Phase 2: allow reopening resolved/dismissed reports and audited
-- recalculation of disruption impacts after stop schedules are updated.
-- Additive only. Direct table UPDATE/DELETE grants remain absent.

create or replace function public.update_trip_disruption_status(
  p_trip_id uuid,
  p_disruption_id uuid,
  p_status text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_previous_status text;
  v_action text;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.can_edit_trip(p_trip_id) then
    raise exception 'trip_edit_permission_required' using errcode = '42501';
  end if;
  if p_status not in ('reported', 'resolved', 'dismissed') then
    raise exception 'invalid_disruption_status' using errcode = '22023';
  end if;

  select status into v_previous_status
  from public.trip_disruptions
  where id = p_disruption_id and trip_id = p_trip_id
  for update;

  if not found then
    raise exception 'disruption_not_found' using errcode = 'P0002';
  end if;

  if v_previous_status = p_status then
    return p_status;
  end if;

  update public.trip_disruptions
  set status = p_status,
      resolved_at = case when p_status in ('resolved', 'dismissed') then now() else null end
  where id = p_disruption_id and trip_id = p_trip_id;

  v_action := case when p_status = 'reported' then 'edited' else p_status end;

  insert into public.trip_disruption_activity (
    disruption_id, trip_id, actor_user_id, action, from_status, to_status, metadata
  ) values (
    p_disruption_id,
    p_trip_id,
    v_user_id,
    v_action,
    v_previous_status,
    p_status,
    jsonb_build_object('source', 'traveller_action')
  );

  return p_status;
end;
$$;

revoke all on function public.update_trip_disruption_status(uuid,uuid,text) from public, anon;
grant execute on function public.update_trip_disruption_status(uuid,uuid,text) to authenticated;

create or replace function public.reassess_trip_disruption_impacts(
  p_trip_id uuid,
  p_disruption_id uuid,
  p_impacts jsonb
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_category text;
  v_status text;
  v_impact jsonb;
  v_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.can_edit_trip(p_trip_id) then
    raise exception 'trip_edit_permission_required' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_impacts, '[]'::jsonb)) <> 'array'
    or jsonb_array_length(coalesce(p_impacts, '[]'::jsonb)) > 100 then
    raise exception 'invalid_impact_payload' using errcode = '22023';
  end if;

  select category, status into v_category, v_status
  from public.trip_disruptions
  where id = p_disruption_id and trip_id = p_trip_id
  for update;

  if not found then
    raise exception 'disruption_not_found' using errcode = 'P0002';
  end if;

  if v_status in ('resolved', 'dismissed') then
    return 0;
  end if;

  delete from public.trip_disruption_impacts
  where trip_id = p_trip_id and disruption_id = p_disruption_id;

  for v_impact in select value from jsonb_array_elements(coalesce(p_impacts, '[]'::jsonb))
  loop
    if jsonb_typeof(v_impact) <> 'object'
      or jsonb_typeof(coalesce(v_impact->'evidence', '{}'::jsonb)) <> 'object'
      or octet_length(v_impact::text) > 8192 then
      raise exception 'invalid_impact_payload' using errcode = '22023';
    end if;

    if (nullif(v_impact->>'affectedItemId', '') is not null
        and (v_impact->>'affectedItemId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
      or (nullif(v_impact->>'affectedBookingId', '') is not null
        and (v_impact->>'affectedBookingId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
      raise exception 'invalid_impact_reference' using errcode = '22023';
    end if;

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
      p_disruption_id,
      p_trip_id,
      nullif(v_impact->>'affectedItemId', '')::uuid,
      nullif(v_impact->>'affectedBookingId', '')::uuid,
      v_impact->>'impactType',
      case when v_impact->>'impactLevel' = 'high' and v_category <> 'cancellation'
        then 'warning' else v_impact->>'impactLevel' end,
      v_impact->>'confidence',
      v_impact->>'explanation',
      (coalesce(v_impact->'evidence', '{}'::jsonb) - 'verification' - 'source')
        || jsonb_build_object('source', 'traveller_report', 'verification', 'unverified')
    );
    v_count := v_count + 1;
  end loop;

  insert into public.trip_disruption_activity (
    disruption_id, trip_id, actor_user_id, action, metadata
  ) values (
    p_disruption_id, p_trip_id, v_user_id, 'assessed',
    jsonb_build_object('reason', 'schedule_updated', 'impact_count', v_count)
  );

  return v_count;
end;
$$;

revoke all on function public.reassess_trip_disruption_impacts(uuid,uuid,jsonb) from public, anon;
grant execute on function public.reassess_trip_disruption_impacts(uuid,uuid,jsonb) to authenticated;
