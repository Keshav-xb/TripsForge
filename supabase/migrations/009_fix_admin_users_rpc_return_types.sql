-- Fix the platform admin users RPC return-column types.
-- auth.users.email is varchar; the RPC contract declares text. Cast each
-- returned column explicitly so PL/pgSQL's RETURNS TABLE types match exactly.

create or replace function public.platform_admin_list_users(row_limit integer default 100)
returns table(
  user_id uuid,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  saved_trip_count bigint
)
language plpgsql stable security definer set search_path = public, auth
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
    select
      u.id::uuid,
      u.email::text,
      u.created_at::timestamptz,
      u.last_sign_in_at::timestamptz,
      (select count(*) from public.saved_trips st where st.user_id = u.id)::bigint
    from auth.users u
    order by u.created_at desc
    limit greatest(1, least(coalesce(row_limit, 100), 250));
end;
$$;

revoke all on function public.platform_admin_list_users(integer) from public;
grant execute on function public.platform_admin_list_users(integer) to authenticated;
