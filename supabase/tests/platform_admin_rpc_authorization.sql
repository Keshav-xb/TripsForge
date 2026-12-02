-- TripsForge admin RPC authorization regression check.
-- Run in Supabase SQL Editor (production or staging) as the database owner.
-- Uses a fabricated non-admin UUID and rolls back all changes.
-- No service-role key or real user's credentials are required.

begin;

-- Create transaction-scoped sentinel rows as the database owner.
-- They are verified unchanged after impersonating a non-admin and rolled back.
do $$
declare
  test_flag_key text := 'security_test_' || replace(gen_random_uuid()::text, '-', '');
  test_setting_key text := 'security_test_' || replace(gen_random_uuid()::text, '-', '');
begin
  insert into public.platform_feature_flags (key, label, description, enabled)
  values (test_flag_key, 'Security test sentinel', 'Temporary RLS regression row.', false);
  insert into public.platform_settings (key, label, description, value)
  values (test_setting_key, 'Security test sentinel', 'Temporary RLS regression row.', 'false'::jsonb);
  perform set_config('tripsforge.test_flag_key', test_flag_key, true);
  perform set_config('tripsforge.test_setting_key', test_setting_key, true);
end;
$$;


-- Verify the admin RPCs are executable by authenticated users, but not anon.
do $$
declare f record; found_count integer := 0;
begin
  for f in
    select p.oid, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'platform_admin_dashboard',
        'platform_admin_list_users',
        'platform_admin_list_saved_trips',
        'platform_admin_list_audit',
        'platform_admin_set_trip_visibility'
      )
  loop
    found_count := found_count + 1;
    if has_function_privilege('anon', f.oid, 'EXECUTE') then
      raise exception 'FAIL: anon can execute public.%', f.proname;
    end if;
    if not has_function_privilege('authenticated', f.oid, 'EXECUTE') then
      raise exception 'FAIL: authenticated cannot execute public.%', f.proname;
    end if;
  end loop;
  if found_count <> 5 then
    raise exception 'FAIL: expected 5 admin RPCs, found %', found_count;
  end if;
  raise notice 'PASS: RPC execute grants are scoped correctly';
end;
$$;

-- Simulate a logged-in, non-admin JWT. This UUID is deliberately fabricated.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

set local role authenticated;

do $$
declare denied boolean;
begin
  denied := false;
  begin perform public.platform_admin_dashboard();
  exception when sqlstate '42501' then denied := true;
  end;
  if not denied then raise exception 'FAIL: dashboard allowed non-admin'; end if;
  raise notice 'PASS: dashboard denies non-admin';

  denied := false;
  begin perform public.platform_admin_list_users(1);
  exception when sqlstate '42501' then denied := true;
  end;
  if not denied then raise exception 'FAIL: user directory allowed non-admin'; end if;
  raise notice 'PASS: user directory denies non-admin';

  denied := false;
  begin perform public.platform_admin_list_saved_trips(1);
  exception when sqlstate '42501' then denied := true;
  end;
  if not denied then raise exception 'FAIL: saved-trip directory allowed non-admin'; end if;
  raise notice 'PASS: saved-trip directory denies non-admin';

  denied := false;
  begin perform public.platform_admin_list_audit(1);
  exception when sqlstate '42501' then denied := true;
  end;
  if not denied then raise exception 'FAIL: audit log allowed non-admin'; end if;
  raise notice 'PASS: audit log denies non-admin';

  denied := false;
  begin
    perform public.platform_admin_set_trip_visibility(
      '00000000-0000-0000-0000-000000000002'::uuid,
      true
    );
  exception when sqlstate '42501' then denied := true;
  end;
  if not denied then raise exception 'FAIL: trip moderation allowed non-admin'; end if;
  raise notice 'PASS: trip moderation denies non-admin';
  raise notice 'PASS: all non-admin RPC authorization checks passed';
end;
$$;

-- Verify direct table access is also blocked by RLS/grants for a non-admin.
do $$
declare
  test_flag_key text := current_setting('tripsforge.test_flag_key');
  test_setting_key text := current_setting('tripsforge.test_setting_key');
  visible_rows bigint;
  affected_rows integer;
  denied boolean;
begin
  select count(*) into visible_rows
    from public.platform_feature_flags where key = test_flag_key;
  if visible_rows <> 0 then
    raise exception 'FAIL: non-admin can read protected feature flag';
  end if;

  update public.platform_feature_flags set enabled = true where key = test_flag_key;
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then
    raise exception 'FAIL: non-admin changed protected feature flag';
  end if;

  delete from public.platform_feature_flags where key = test_flag_key;
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then
    raise exception 'FAIL: non-admin deleted protected feature flag';
  end if;

  denied := false;
  begin
    insert into public.platform_feature_flags (key, label, description, enabled)
    values ('security_test_forbidden_flag', 'Forbidden', 'Should be rejected', true);
  exception when sqlstate '42501' then denied := true;
  end;
  if not denied then
    raise exception 'FAIL: non-admin inserted protected feature flag';
  end if;

  select count(*) into visible_rows
    from public.platform_settings where key = test_setting_key;
  if visible_rows <> 0 then
    raise exception 'FAIL: non-admin can read protected platform setting';
  end if;

  update public.platform_settings set value = 'true'::jsonb where key = test_setting_key;
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then
    raise exception 'FAIL: non-admin changed protected platform setting';
  end if;

  delete from public.platform_settings where key = test_setting_key;
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then
    raise exception 'FAIL: non-admin deleted protected platform setting';
  end if;

  denied := false;
  begin
    insert into public.platform_settings (key, label, description, value)
    values ('security_test_forbidden_setting', 'Forbidden', 'Should be rejected', 'true'::jsonb);
  exception when sqlstate '42501' then denied := true;
  end;
  if not denied then
    raise exception 'FAIL: non-admin inserted protected platform setting';
  end if;

  select count(*) into visible_rows from public.platform_admin_audit_log;
  if visible_rows <> 0 then
    raise exception 'FAIL: non-admin can read admin audit log';
  end if;

  denied := false;
  begin
    perform count(*) from public.platform_admins;
  exception when sqlstate '42501' then denied := true;
  end;
  if not denied then
    raise exception 'FAIL: non-admin can read platform admin membership';
  end if;

  raise notice 'PASS: protected admin tables deny non-admin access';
end;
$$;

-- Confirm attempted mutations did not alter the owner-created sentinels.
reset role;
do $$
declare
  test_flag_key text := current_setting('tripsforge.test_flag_key');
  test_setting_key text := current_setting('tripsforge.test_setting_key');
begin
  if not exists (
    select 1 from public.platform_feature_flags
    where key = test_flag_key and enabled = false
  ) then
    raise exception 'FAIL: feature flag sentinel changed or disappeared';
  end if;
  if not exists (
    select 1 from public.platform_settings
    where key = test_setting_key and value = 'false'::jsonb
  ) then
    raise exception 'FAIL: platform setting sentinel changed or disappeared';
  end if;
  raise notice 'PASS: protected table rows remained unchanged';
end;
$$;
rollback;

