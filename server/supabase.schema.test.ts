import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/001_saved_trips.sql"), "utf8");
const routeEvidenceMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/007_server_owned_route_evidence.sql"),
  "utf8",
);
const routeFoundationMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/004_travel_intelligence_foundation.sql"),
  "utf8",
);

describe("TripsForge Supabase saved-trip policy", () => {
  it("enables RLS and scopes every private-trip operation to the authenticated user", () => {
    expect(migration).toContain("alter table public.saved_trips enable row level security");
    expect(migration).toContain("revoke all on table public.saved_trips from anon, authenticated");
    expect(migration).toContain("grant select, insert, update, delete on table public.saved_trips to authenticated");
    expect(migration.split("(select auth.uid()) = user_id").length - 1).toBe(5);
  });

  it("exposes shared routes only through an explicit public-share function", () => {
    expect(migration).toContain("create or replace function public.get_shared_trip");
    expect(migration).toContain("st.share_code = trip_share_code and st.is_public = true");
    expect(migration).toContain("grant execute on function public.get_shared_trip(text) to anon, authenticated");
  });

  it("keeps provider location and raw observation data server-owned", () => {
    expect(routeEvidenceMigration).toContain("alter table public.travel_locations enable row level security");
    expect(routeEvidenceMigration).toContain("alter table public.provider_observations enable row level security");
    expect(routeEvidenceMigration).toContain("revoke all on table public.travel_locations from public, anon, authenticated");
    expect(routeEvidenceMigration).toContain("revoke all on table public.provider_observations from public, anon, authenticated");
    expect(routeEvidenceMigration).not.toMatch(/create policy .* on public\\.(travel_locations|provider_observations)/i);
  });

  it("preserves owner-scoped read access to route results without client writes", () => {
    expect(routeFoundationMigration).toContain('create policy "Users can read their route results" on public.travel_route_results');
    expect(routeFoundationMigration).toContain("r.user_id = (select auth.uid())");
    expect(routeEvidenceMigration).toContain("revoke all on table public.travel_route_results from public, anon, authenticated");
    expect(routeEvidenceMigration).toContain("grant select on table public.travel_route_results to authenticated");
    expect(routeEvidenceMigration).not.toMatch(/grant (insert|update|delete).*travel_route_results/i);
  });

  it("keeps trip squad waitlist insert-only for anonymous visitors with RLS enabled", () => {
    const waitlistMigration = readFileSync(
      resolve(process.cwd(), "supabase/migrations/015_trip_squad_waitlist.sql"),
      "utf8",
    );
    expect(waitlistMigration).toContain("alter table public.trip_squad_waitlist enable row level security");
    expect(waitlistMigration).toContain("revoke all on table public.trip_squad_waitlist from public, anon, authenticated");
    expect(waitlistMigration).toContain("grant insert on table public.trip_squad_waitlist to anon, authenticated");
    expect(waitlistMigration).not.toMatch(/grant select.*to anon/i);
  });
});
