import { supabase } from "@/lib/supabase";
import { routeFromRow, type RouteRecord } from "@/lib/routeData";

export async function listExploreRoutes(): Promise<{ routes: RouteRecord[]; source: "supabase" | "empty" | "error" }> {
  const { data, error } = await supabase
    .from("travel_routes")
    .select("*")
    .eq("published", true)
    .order("sort_order", { ascending: true });

  if (error) return { routes: [], source: "error" };
  if (!data?.length) return { routes: [], source: "empty" };
  return { routes: data.map((row) => routeFromRow(row as Record<string, unknown>)), source: "supabase" };
}

export async function getExploreRoute(slug: string): Promise<{ route: RouteRecord | null; source: "supabase" | "empty" | "error" }> {
  const { data, error } = await supabase.from("travel_routes").select("*").eq("slug", slug).eq("published", true).maybeSingle();
  if (error) return { route: null, source: "error" };
  if (data) return { route: routeFromRow(data as Record<string, unknown>), source: "supabase" };
  return { route: null, source: "empty" };
}
