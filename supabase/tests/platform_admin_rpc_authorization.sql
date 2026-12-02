-- TripsForge admin RPC authorization regression check.
-- Run in Supabase SQL Editor (production or staging) as the database owner.
-- This uses a fabricated non-admin user UUID and rolls back all changes.
-- It does NOT require or expose a service-role key or a real user's credentials.

begin;

-- Verify the admin RPCs are executable by authenticated users, but not anon.
do $$
declare f record;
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
    if has_function_privilege('anon', f.oid, 'EXECUTE') then
      raise exception 'FAIL: anon can execute public.%', f.proname;
    end if;
    if not has_function_privilege('authenticated', f.oid, 'EXECUTE') then
      raise exception 'FAIL: authenticated cannot execute public.%', f.proname;
    end if;
  end loop;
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
begin
  begin
    perform public.platform_admin_dashboard();
  exception when sqlstate '42501' then
    raise notice 'PASS: dashboard denies non-admin';
    goto users_test;
  end;
  raise exception 'FAIL: dashboard allowed non-admin';
  <<users_test>>
  begin
    perform public.platform_admin_list_users(1);
  exception when sqlstate '42501' then
    raise notice 'PASS: user directory denies non-admin';
    goto saved_trips_test;
  end;
  raise exception 'FAIL: user directory allowed non-admin';
  <<saved_trips_test>>
  begin
    perform public.platform_admin_list_saved_trips(1);
  exception when sqlstate '42501' then
    raise notice 'PASS: saved-trip directory denies non-admin';
    goto audit_test;
  end;
  raise exception 'FAIL: saved-trip directory allowed non-admin';
  <<audit_test>>
  begin
    perform public.platform_admin_list_audit(1);
  exception when sqlstate '42501' then
    raise notice 'PASS: audit log denies non-admin';
    goto moderation_test;
  end;
  raise exception 'FAIL: audit log allowed non-admin';
  <<moderation_test>>
  begin
    perform public.platform_admin_set_trip_visibility(
      '00000000-0000-0000-0000-000000000002'::uuid,
      true
    );
  exception when sqlstate '42501' then
    raise notice 'PASS: trip moderation denies non-admin';
    goto complete_test;
  end;
  raise exception 'FAIL: trip moderation allowed non-admin';
  <<complete_test>>
  raise notice 'PASS: all non-admin RPC authorization checks passed';
end;
$$;

reset role;
rollback;
