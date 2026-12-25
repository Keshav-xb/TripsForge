-- Wayfinder: create the collaborative workspace snapshot for a legacy saved itinerary.
-- This is a one-time import. Existing workspace data is never overwritten.

create or replace function public.ensure_saved_trip_workspace(p_saved_trip_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_saved public.saved_trips%rowtype;
  v_workspace_id uuid;
  v_day jsonb;
  v_activity jsonb;
  v_activity_order integer;
  v_day_number integer;
  v_day_id uuid;
  v_item_type text;
  v_currency text;
  v_days jsonb;
  v_activities jsonb;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  select * into v_saved
  from public.saved_trips
  where id = p_saved_trip_id and user_id = v_user_id;

  if not found then
    raise exception 'saved_trip_not_found_or_not_owned' using errcode = '42501';
  end if;

  -- Idempotency: never replace a workspace that may already contain collaborator edits.
  select id into v_workspace_id
  from public.trips
  where legacy_saved_trip_id = v_saved.id and owner_id = v_user_id;

  if v_workspace_id is not null then
    return v_workspace_id;
  end if;

  v_currency := upper(coalesce(v_saved.itinerary_json #>> '{plan,currency}', 'INR'));
  if v_currency !~ '^[A-Z]{3}$' then
    v_currency := 'INR';
  end if;

  insert into public.trips (
    owner_id, legacy_saved_trip_id, title, destination_name,
    start_date, end_date, currency, budget_amount
  ) values (
    v_user_id, v_saved.id, v_saved.title, v_saved.destination,
    v_saved.start_date, v_saved.end_date, v_currency, v_saved.budget
  )
  on conflict (legacy_saved_trip_id) do nothing
  returning id into v_workspace_id;

  if v_workspace_id is null then
    select id into v_workspace_id
    from public.trips
    where legacy_saved_trip_id = v_saved.id and owner_id = v_user_id;
    if v_workspace_id is null then
      raise exception 'workspace_import_conflict' using errcode = '23505';
    end if;
    return v_workspace_id;
  end if;

  v_days := v_saved.itinerary_json -> 'days';
  if coalesce(jsonb_typeof(v_days), '') <> 'array' then
    v_days := '[]'::jsonb;
  end if;

  if jsonb_array_length(v_days) > 366 then
    raise exception 'saved_itinerary_has_too_many_days' using errcode = '22023';
  end if;

  for v_day, v_day_number in
    select value, ordinality::integer
    from jsonb_array_elements(v_days) with ordinality
  loop
    insert into public.trip_days (trip_id, day_number, trip_date, title, notes)
    values (
      v_workspace_id,
      v_day_number,
      case when v_saved.start_date is not null
        then v_saved.start_date + (v_day_number - 1)
        else null end,
      left(coalesce(v_day->>'title', 'Day ' || v_day_number), 200),
      nullif(left(coalesce(v_day->>'subtitle', ''), 2000), '')
    )
    returning id into v_day_id;

    v_activities := v_day -> 'activities';
    if coalesce(jsonb_typeof(v_activities), '') <> 'array' then
      v_activities := '[]'::jsonb;
    end if;

    if jsonb_array_length(v_activities) > 100 then
      raise exception 'saved_itinerary_day_has_too_many_items' using errcode = '22023';
    end if;

    for v_activity, v_activity_order in
      select value, ordinality::integer
      from jsonb_array_elements(v_activities) with ordinality
    loop
      v_item_type := coalesce(v_activity->>'item_type', v_activity->>'itemType', 'activity');
      if v_item_type not in ('activity','attraction','restaurant','accommodation','transport','note','other') then
        v_item_type := case
          when lower(coalesce(v_activity->>'category','')) in ('food','restaurant') then 'restaurant'
          else 'activity'
        end;
      end if;

      insert into public.trip_items (
        trip_id, day_id, item_type, title, description,
        estimated_cost, currency, verification_status, source_metadata, sort_order
      ) values (
        v_workspace_id,
        v_day_id,
        v_item_type,
        left(coalesce(nullif(v_activity->>'title',''), 'Untitled itinerary item'), 200),
        left(coalesce(v_activity->>'description',''), 4000),
        case
          when coalesce(v_activity->>'cost','') ~ '^[0-9]+([.][0-9]{1,2})?$'
            then (v_activity->>'cost')::numeric
          else null
        end,
        v_currency,
        'unverified',
        jsonb_build_object(
          'import_source', 'saved_trips.itinerary_json',
          'legacy_activity_id', v_activity->>'id',
          'local_time', v_activity->>'time',
          'duration', v_activity->>'duration',
          'category', v_activity->>'category',
          'location', v_activity->'location',
          'address', v_activity->>'address',
          'source_url', v_activity->>'sourceUrl'
        ),
        v_activity_order
      );
    end loop;
  end loop;

  return v_workspace_id;
end;
$$;

revoke all on function public.ensure_saved_trip_workspace(uuid) from public, anon;
grant execute on function public.ensure_saved_trip_workspace(uuid) to authenticated;
