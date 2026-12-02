-- TripsForge platform admin console foundation.
-- Admin membership is provisioned only by a trusted database operator.
-- Never expose service-role credentials in the browser.

create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin','content_manager','support','analyst')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from public, anon, authenticated;
grant all on public.platform_admins to service_role;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public, auth
as $$ select exists (select 1 from public.platform_admins where user_id = (select auth.uid()) and is_active = true); $$;
revoke all on function public.is_platform_admin() from public;
grant execute on function public.is_platform_admin() to authenticated;

create table if not exists public.platform_feature_flags (
  key text primary key check (key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  label text not null check (char_length(label) between 2 and 120),
  description text not null default '',
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.platform_feature_flags enable row level security;
revoke all on public.platform_feature_flags from public, anon, authenticated;
grant select, insert, update, delete on public.platform_feature_flags to authenticated;
create policy "Platform admins manage feature flags" on public.platform_feature_flags for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

create table if not exists public.platform_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  label text not null check (char_length(label) between 2 and 120),
  description text not null default '',
  value jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from public, anon, authenticated;
grant select, insert, update, delete on public.platform_settings to authenticated;
create policy "Platform admins manage platform settings" on public.platform_settings for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

insert into public.platform_feature_flags (key,label,description,enabled) values
  ('transport.search_v2','Transport search v2','Use the current transport search experience.',true),
  ('routes.catalogue','Curated route catalogue','Show the curated multi-stop route catalogue.',true),
  ('journal.enabled','Travel journal','Show editorial travel journal content.',true)
on conflict (key) do nothing;
insert into public.platform_settings (key,label,description,value) values
  ('support.contact_email','Support contact email','Public customer support address.','"contact@tripsforge.com"'::jsonb),
  ('platform.maintenance_mode','Maintenance mode','Flag only. Public-app maintenance behavior needs frontend integration.','false'::jsonb)
on conflict (key) do nothing;

create table if not exists public.platform_admin_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists platform_admin_audit_created_idx on public.platform_admin_audit_log(created_at desc);
alter table public.platform_admin_audit_log enable row level security;
revoke all on public.platform_admin_audit_log from public, anon, authenticated;
grant select on public.platform_admin_audit_log to authenticated;
create policy "Platform admins read audit log" on public.platform_admin_audit_log for select to authenticated using (public.is_platform_admin());

create or replace function public.log_platform_admin_change()
returns trigger language plpgsql security definer set search_path = public, auth
as $$
declare old_row jsonb; new_row jsonb; row_id text;
begin
  if tg_op = 'INSERT' then new_row := to_jsonb(new); row_id := coalesce(new_row->>'id',new_row->>'key',new_row->>'slug');
  elsif tg_op = 'UPDATE' then old_row := to_jsonb(old); new_row := to_jsonb(new); row_id := coalesce(new_row->>'id',new_row->>'key',new_row->>'slug');
  else old_row := to_jsonb(old); row_id := coalesce(old_row->>'id',old_row->>'key',old_row->>'slug'); end if;
  insert into public.platform_admin_audit_log(actor_user_id,action,table_name,record_id,before_data,after_data)
  values (auth.uid(),lower(tg_op),tg_table_name,row_id,old_row,new_row);
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function public.log_platform_admin_change() from public;
drop trigger if exists platform_routes_admin_audit on public.travel_routes;
create trigger platform_routes_admin_audit after insert or update or delete on public.travel_routes for each row execute function public.log_platform_admin_change();
drop trigger if exists platform_flags_admin_audit on public.platform_feature_flags;
create trigger platform_flags_admin_audit after insert or update or delete on public.platform_feature_flags for each row execute function public.log_platform_admin_change();
drop trigger if exists platform_settings_admin_audit on public.platform_settings;
create trigger platform_settings_admin_audit after insert or update or delete on public.platform_settings for each row execute function public.log_platform_admin_change();

grant insert, update, delete on public.travel_routes to authenticated;
create policy "Platform admins read all routes" on public.travel_routes for select to authenticated using (public.is_platform_admin());
create policy "Platform admins create routes" on public.travel_routes for insert to authenticated with check (public.is_platform_admin());
create policy "Platform admins update routes" on public.travel_routes for update to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy "Platform admins delete routes" on public.travel_routes for delete to authenticated using (public.is_platform_admin());

create or replace function public.platform_admin_dashboard()
returns jsonb language plpgsql stable security definer set search_path = public, auth
as $$
begin
  if not public.is_platform_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users_total',(select count(*) from auth.users),
    'users_30d',(select count(*) from auth.users where created_at >= now() - interval '30 days'),
    'saved_trips_total',(select count(*) from public.saved_trips),
    'workspace_trips_total',(select count(*) from public.trips),
    'routes_total',(select count(*) from public.travel_routes),
    'routes_published',(select count(*) from public.travel_routes where published = true),
    'routes_unpublished',(select count(*) from public.travel_routes where published = false),
    'admins_active',(select count(*) from public.platform_admins where is_active = true)
  );
end;
$$;

create or replace function public.platform_admin_list_users(row_limit integer default 100)
returns table(user_id uuid,email text,created_at timestamptz,last_sign_in_at timestamptz,saved_trip_count bigint)
language plpgsql stable security definer set search_path = public, auth
as $$
begin
  if not public.is_platform_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  return query select u.id,u.email,u.created_at,u.last_sign_in_at,(select count(*) from public.saved_trips st where st.user_id = u.id)
    from auth.users u order by u.created_at desc limit greatest(1,least(coalesce(row_limit,100),250));
end;
$$;

create or replace function public.platform_admin_list_saved_trips(row_limit integer default 100)
returns table(trip_id uuid,owner_id uuid,owner_email text,title text,destination text,start_date date,end_date date,budget integer,is_public boolean,created_at timestamptz,updated_at timestamptz)
language plpgsql stable security definer set search_path = public, auth
as $$
begin
  if not public.is_platform_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  return query select st.id,st.user_id,u.email,st.title,st.destination,st.start_date,st.end_date,st.budget,st.is_public,st.created_at,st.updated_at
    from public.saved_trips st left join auth.users u on u.id = st.user_id order by st.updated_at desc
    limit greatest(1,least(coalesce(row_limit,100),250));
end;
$$;

create or replace function public.platform_admin_list_audit(row_limit integer default 100)
returns table(id bigint,actor_user_id uuid,actor_email text,action text,table_name text,record_id text,created_at timestamptz)
language plpgsql stable security definer set search_path = public, auth
as $$
begin
  if not public.is_platform_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  return query select a.id,a.actor_user_id,u.email,a.action,a.table_name,a.record_id,a.created_at
    from public.platform_admin_audit_log a left join auth.users u on u.id = a.actor_user_id order by a.created_at desc
    limit greatest(1,least(coalesce(row_limit,100),250));
end;
$$;
revoke all on function public.platform_admin_dashboard() from public;
revoke all on function public.platform_admin_list_users(integer) from public;
revoke all on function public.platform_admin_list_saved_trips(integer) from public;
revoke all on function public.platform_admin_list_audit(integer) from public;
grant execute on function public.platform_admin_dashboard() to authenticated;
grant execute on function public.platform_admin_list_users(integer) to authenticated;
grant execute on function public.platform_admin_list_saved_trips(integer) to authenticated;
grant execute on function public.platform_admin_list_audit(integer) to authenticated;

-- Admin-only trip moderation. Itinerary JSON is not returned or modified.
create or replace function public.platform_admin_set_trip_visibility(target_trip_id uuid, make_public boolean)
returns void language plpgsql security definer set search_path = public, auth
as $$
declare current_public boolean; trip_title text;
begin
  if not public.is_platform_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  select is_public,title into current_public,trip_title from public.saved_trips where id = target_trip_id for update;
  if not found then raise exception 'Trip not found' using errcode = 'P0002'; end if;
  update public.saved_trips set is_public = make_public where id = target_trip_id;
  insert into public.platform_admin_audit_log(actor_user_id,action,table_name,record_id,before_data,after_data)
  values (auth.uid(),'update','saved_trips',target_trip_id::text,jsonb_build_object('title',trip_title,'is_public',current_public),jsonb_build_object('title',trip_title,'is_public',make_public));
end;
$$;
revoke all on function public.platform_admin_set_trip_visibility(uuid,boolean) from public;
grant execute on function public.platform_admin_set_trip_visibility(uuid,boolean) to authenticated;
