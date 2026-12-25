-- Wayfinder Phase 2 foundation: audited disruption resolution & dismissal.
-- Additive only. Direct table UPDATE grants on trip_disruptions remain absent.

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
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.can_edit_trip(p_trip_id) then
    raise exception 'trip_edit_permission_required' using errcode = '42501';
  end if;
  if p_status not in ('resolved', 'dismissed') then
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
      resolved_at = now()
  where id = p_disruption_id and trip_id = p_trip_id;

  insert into public.trip_disruption_activity (
    disruption_id, trip_id, actor_user_id, action, from_status, to_status, metadata
  ) values (
    p_disruption_id,
    p_trip_id,
    v_user_id,
    p_status,
    v_previous_status,
    p_status,
    jsonb_build_object('source', 'traveller_action')
  );

  return p_status;
end;
$$;

revoke all on function public.update_trip_disruption_status(uuid,uuid,text) from public, anon;
grant execute on function public.update_trip_disruption_status(uuid,uuid,text) to authenticated;
