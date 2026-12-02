# TripsForge platform admin setup

The admin console is available at `/admin`. It is private and requires an authenticated Supabase user explicitly provisioned in `public.platform_admins`.

## Apply the database migration

In the Supabase SQL Editor for the production project, run the complete migration:

`supabase/migrations/008_platform_admin_console.sql`

The migration creates the admin allowlist, feature flags, editable platform settings, route-catalogue permissions, admin-only dashboard RPCs, trip visibility moderation, and audit logging. It does not put a Supabase service-role key in the browser.

## Provision the founder account

1. Sign in to TripsForge using the exact email you will use for admin access.
2. In Supabase SQL Editor, replace `YOUR_LOGIN_EMAIL` below with that email and run:

```sql
insert into public.platform_admins (user_id, role, is_active)
select id, 'owner', true
from auth.users
where lower(email) = lower('YOUR_LOGIN_EMAIL')
on conflict (user_id) do update
set role = 'owner', is_active = true;
```

3. Confirm the query inserted or updated one row. If it returned zero rows, the email does not match an existing Supabase Auth account.
4. Open `https://www.tripsforge.com/admin` and sign in.

## Security notes

- Admin membership is not derived from a user-editable profile field.
- Admin-only RPCs verify the authenticated user server-side.
- Route edits, feature-flag changes, settings changes, and trip visibility moderation are recorded in the audit log.
- The admin trip directory returns trip metadata only, not itinerary JSON.
- Feature flags and maintenance mode are stored, but a flag affects public behavior only after the relevant frontend code reads it.
- Account suspension, password reset, billing, provider credentials, deployment control, and admin-role provisioning require trusted server-side integrations. They are intentionally not exposed as browser-side buttons.
- Never put a Supabase service-role key in any `VITE_*` variable.
