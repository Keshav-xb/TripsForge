-- Fix the platform admin saved-trips RPC return-column types.
-- auth.users.email is varchar while owner_email is declared text.

create or replace function public.platform_admin_list_saved_trips(row_limit integer default 100)
returns table(
  trip_id uuid,
  owner_id uuid,
  owner_email text,
  title text,
  destination text,
  start_date date,
  end_date date,
  budget integer,
  is_public boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql stable security definer set search_path = public, auth
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
    select
      st.id::uuid,
      st.user_id::uuid,
      u.email::text,
      st.title::text,
      st.destination::text,
      st.start_date::date,
      st.end_date::date,
      st.budget::integer,
      st.is_public::boolean,
      st.created_at::timestamptz,
      st.updated_at::timestamptz
    from public.saved_trips st
    left join auth.users u on u.id = st.user_id
    order by st.updated_at desc
    limit greatest(1, least(coalesce(row_limit, 100), 250));
end;
$$;

revoke all on function public.platform_admin_list_saved_trips(integer) from public;
grant execute on function public.platform_admin_list_saved_trips(integer) to authenticated;
