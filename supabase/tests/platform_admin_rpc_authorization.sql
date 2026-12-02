-- TripsForge admin RPC authorization regression check.
-- Run in Supabase SQL Editor (production or staging) as the database owner.
-- Uses a fabricated non-admin UUID and rolls back all changes.
-- No service-role key or real user's credentials are required.

begin;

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

reset role;
rollback;
