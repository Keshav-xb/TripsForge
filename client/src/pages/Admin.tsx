import { useCallback, useEffect, useMemo, useState } from "react";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import type { ReactNode } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { setPageSEO } from "@/lib/seo";
import { userFacingError } from "@/lib/userFacingError";
import {
  Activity, ArrowUpRight, Check, ChevronRight, CircleAlert, Compass,
  Flag, LayoutDashboard, LoaderCircle, LogOut, MapPinned,
  RefreshCw, Save, Search, Settings2, ShieldCheck, Trash2, Users, X,
} from "lucide-react";

type Section = "overview" | "users" | "trips" | "routes" | "features" | "settings" | "audit";
type Metric = { label: string; value: number; note: string };
type RouteRow = Record<string, any>;
type UserRow = { user_id: string; email: string | null; created_at: string; last_sign_in_at: string | null; saved_trip_count: number };
type TripRow = { trip_id: string; owner_id: string; owner_email: string | null; title: string; destination: string; start_date: string; end_date: string; budget: number; is_public: boolean; created_at: string; updated_at: string };
type FlagRow = { key: string; label: string; description: string; enabled: boolean; updated_at: string; updated_by: string | null };
type SettingRow = { key: string; label: string; description: string; value: unknown; updated_at: string; updated_by: string | null };
type AuditRow = { id: number; actor_user_id: string | null; actor_email: string | null; action: string; table_name: string; record_id: string | null; created_at: string };

const nav: { id: Section; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, group: "Workspace" },
  { id: "users", label: "Users", icon: Users, group: "Workspace" },
  { id: "trips", label: "Trips", icon: Compass, group: "Workspace" },
  { id: "routes", label: "Route catalogue", icon: MapPinned, group: "Manage" },
  { id: "features", label: "Feature flags", icon: Flag, group: "Manage" },
  { id: "settings", label: "Platform settings", icon: Settings2, group: "Manage" },
  { id: "audit", label: "Audit log", icon: Activity, group: "Security" },
];

const number = (value: unknown) => Number(value ?? 0).toLocaleString("en-IN");
const date = (value: string | null | undefined) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Never";
const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1.5 text-xs font-semibold text-[#657a73]"><span>{label}</span>{children}</label>;
}
const inputClass = "w-full rounded-xl border border-[#d8ded6] bg-white px-3 py-2.5 text-sm text-[#163d35] outline-none transition focus:border-[#17312b] focus:ring-2 focus:ring-[#17312b]/12";

export default function Admin() {
  const auth = useAuth();
  const [, navigate] = useLocation();
  const [section, setSection] = useState<Section>("overview");
  const [access, setAccess] = useState<"checking" | "allowed" | "denied">("checking");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stats, setStats] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<UserRow[]>([]);
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [routes, setRoutes] = useState<RouteRow[]>([]);
  const [flags, setFlags] = useState<FlagRow[]>([]);
  const [settings, setSettings] = useState<SettingRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<RouteRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [newFlag, setNewFlag] = useState(false);
  const [flagDraft, setFlagDraft] = useState({ key: "", label: "", description: "", enabled: false });

  useEffect(() => { setPageSEO({ title: "Platform Admin | TripsForge", description: "Private TripsForge platform administration.", path: "/admin", indexable: false }); }, []);

  useEffect(() => {
    let active = true;
    if (auth.loading) return;
    if (!auth.user) { setAccess("denied"); return; }
    setAccess("checking");
    void supabase.rpc("is_platform_admin").then(({ data, error: rpcError }) => {
      if (!active) return;
      if (rpcError) { setError("Admin access could not be verified. Apply the platform admin migration and provision your account."); setAccess("denied"); return; }
      setAccess(data === true ? "allowed" : "denied");
    });
    return () => { active = false; };
  }, [auth.loading, auth.user?.id]);

  useEffect(() => {
    if (!auth.loading && access === "denied") navigate("/404");
  }, [auth.loading, access, navigate]);

  const load = useCallback(async () => {
    setLoading(true); setError(""); setNotice("");
    try {
      const [dashboard, userRows, tripRows, routeRows, flagRows, settingRows, auditRows] = await Promise.all([
        supabase.rpc("platform_admin_dashboard"),
        supabase.rpc("platform_admin_list_users", { row_limit: 150 }),
        supabase.rpc("platform_admin_list_saved_trips", { row_limit: 150 }),
        supabase.from("travel_routes").select("*").order("sort_order", { ascending: true }),
        supabase.from("platform_feature_flags").select("*").order("key"),
        supabase.from("platform_settings").select("*").order("key"),
        supabase.rpc("platform_admin_list_audit", { row_limit: 100 }),
      ]);
      const failures = [
        ["dashboard RPC", dashboard.error],
        ["users RPC", userRows.error],
        ["saved trips RPC", tripRows.error],
        ["route catalogue query", routeRows.error],
        ["feature flags query", flagRows.error],
        ["platform settings query", settingRows.error],
        ["audit log RPC", auditRows.error],
      ];
      const failed = failures.find(([, failure]) => Boolean(failure));
      if (failed) {
        const [source, failure] = failed;
        const details = typeof failure === "string" ? failure : failure?.message ?? "Unknown Supabase error";
        throw new Error(`${source} failed: ${details}`);
      }
      setStats(dashboard.data ?? {});
      setUsers(userRows.data ?? []);
      setTrips(tripRows.data ?? []);
      setRoutes(routeRows.data ?? []);
      setFlags(flagRows.data ?? []);
      setSettings(settingRows.data ?? []);
      setAudit(auditRows.data ?? []);
    } catch (e) {
      const message = e && typeof e === "object" && "message" in e ? String(e.message) : "Unknown error";
      setError(userFacingError(new Error(message), "Admin data could not be loaded. Please refresh and try again."));
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (access === "allowed") void load(); }, [access, load]);

  const filteredUsers = useMemo(() => users.filter(u => (u.email ?? u.user_id).toLowerCase().includes(query.toLowerCase())), [users, query]);
  const filteredTrips = useMemo(() => trips.filter(t => [t.title, t.destination, t.owner_email ?? ""].join(" ").toLowerCase().includes(query.toLowerCase())), [trips, query]);
  const filteredRoutes = useMemo(() => routes.filter(r => [r.name, r.country, r.region, r.slug].join(" ").toLowerCase().includes(query.toLowerCase())), [routes, query]);

  const saveRoute = async () => {
    if (!draft) return;
    setSaving(true); setError(""); setNotice("");
    const payload = {
      slug: String(draft.slug ?? "").trim(),
      name: String(draft.name ?? "").trim(),
      continent: String(draft.continent ?? "Asia").trim(),
      country: String(draft.country ?? "").trim(),
      region: String(draft.region ?? "").trim(),
      start_destination: String(draft.start_destination ?? "").trim(),
      end_destination: String(draft.end_destination ?? "").trim(),
      intermediate_stops: Array.isArray(draft.intermediate_stops) ? draft.intermediate_stops : [],
      duration_days: Number(draft.duration_days),
      travel_category: String(draft.travel_category ?? "Multi-stop journey"),
      budget_min: Number(draft.budget_min),
      budget_max: Number(draft.budget_max),
      budget_currency: String(draft.budget_currency ?? "INR").toUpperCase(),
      travel_styles: Array.isArray(draft.travel_styles) ? draft.travel_styles : [],
      photo_url: String(draft.photo_url ?? "").trim(),
      overview: String(draft.overview ?? "").trim(),
      highlights: Array.isArray(draft.highlights) ? draft.highlights : [],
      is_sample: Boolean(draft.is_sample),
      published: Boolean(draft.published),
      sort_order: Number(draft.sort_order ?? 0),
      route_kind: draft.route_kind ?? "multi_city",
      primary_transport: draft.primary_transport ?? "mixed",
      recommended_transports: Array.isArray(draft.recommended_transports) ? draft.recommended_transports : [],
    };
    try {
      if (!payload.slug || !payload.name || !payload.country || !payload.start_destination || !payload.end_destination || !payload.photo_url || !payload.overview) throw new Error("Complete the required route fields before saving.");
      if (!/^[A-Z]{3}$/.test(payload.budget_currency) || payload.duration_days < 1 || payload.budget_min < 0 || payload.budget_max < payload.budget_min) throw new Error("Check duration and budget values.");
      const result = draft.id
        ? await supabase.from("travel_routes").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", draft.id)
        : await supabase.from("travel_routes").insert(payload);
      if (result.error) throw result.error;
      setDraft(null); setNotice("Route saved."); await load();
    } catch (e) { setError(userFacingError(e, "Route could not be saved. Please try again.")); }
    finally { setSaving(false); }
  };

  const toggleFlag = async (flag: FlagRow) => {
    setError(""); setNotice("");
    const { error: updateError } = await supabase.from("platform_feature_flags").update({ enabled: !flag.enabled, updated_at: new Date().toISOString(), updated_by: auth.user?.id }).eq("key", flag.key);
    if (updateError) setError(userFacingError(updateError, "That setting could not be updated. Please try again.")); else { setNotice(`“${flag.label}” updated.`); await load(); }
  };

  const saveSetting = async (setting: SettingRow, raw: string) => {
    let value: unknown;
    try { value = JSON.parse(raw); } catch { value = raw; }
    const { error: updateError } = await supabase.from("platform_settings").update({ value, updated_at: new Date().toISOString(), updated_by: auth.user?.id }).eq("key", setting.key);
    if (updateError) setError(userFacingError(updateError, "That setting could not be updated. Please try again.")); else { setNotice("Platform setting saved."); await load(); }
  };

  const createFlag = async () => {
    const key = flagDraft.key.trim().toLowerCase().replace(/\s+/g, "-");
    if (!key || !flagDraft.label.trim()) { setError("Enter a flag key and label."); return; }
    const { error: createError } = await supabase.from("platform_feature_flags").insert({ ...flagDraft, key, updated_by: auth.user?.id });
    if (createError) setError(userFacingError(createError, "The feature flag could not be created. Please try again.")); else { setNewFlag(false); setFlagDraft({ key: "", label: "", description: "", enabled: false }); setNotice("Feature flag created."); await load(); }
  };

  const deleteRoute = async (route: RouteRow) => {
    if (!window.confirm(`Delete “${route.name}” from the route catalogue? This cannot be undone.`)) return;
    const { error: deleteError } = await supabase.from("travel_routes").delete().eq("id", route.id);
    if (deleteError) setError(userFacingError(deleteError, "The route could not be deleted. Please try again.")); else { setNotice("Route deleted."); await load(); }
  };

  if (auth.loading || access !== "allowed") return <div className="grid min-h-screen place-items-center bg-[#f5f2e8] text-[#123a35]"><LoaderCircle className="h-7 w-7 animate-spin" /></div>;

  const activeNav = nav.find(item => item.id === section)!;
  const heading = activeNav.label;
  const metricCards: Metric[] = [
    { label: "Registered users", value: stats.users_total ?? 0, note: `+${number(stats.users_30d)} in the last 30 days` },
    { label: "Saved trips", value: stats.saved_trips_total ?? 0, note: `${number(stats.workspace_trips_total)} workspace trips` },
    { label: "Route catalogue", value: stats.routes_total ?? 0, note: `${number(stats.routes_published)} published` },
    { label: "Active admins", value: stats.admins_active ?? 0, note: `${number(stats.routes_unpublished)} unpublished routes` },
  ];

  return <div className="min-h-screen bg-[#f4f2e9] text-[#163d35] md:flex">
    <aside className="flex w-full flex-col border-b border-[#d9ded6] bg-[#fffdf8] md:min-h-screen md:w-[250px] md:border-b-0 md:border-r">
      <div className="flex items-center justify-between border-b border-[#e6e8df] px-5 py-5"><div><p className="font-display text-xl">TripsForge</p><p className="mt-0.5 text-[10px] font-bold uppercase tracking-[.16em] text-[#74877e]">Platform console</p></div><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#123a35] text-white"><ShieldCheck className="h-4 w-4" /></span></div>
      <nav className="flex gap-1 overflow-x-auto p-3 md:block md:space-y-1">
        {nav.map(item => <button key={item.id} onClick={() => { setSection(item.id); setQuery(""); }} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${section === item.id ? "bg-[#123a35] text-white" : "text-[#61776e] hover:bg-[#f0f2ea] hover:text-[#123a35]"}`}><item.icon className="h-4 w-4" />{item.label}</button>)}
      </nav>
      <div className="mt-auto hidden border-t border-[#e6e8df] p-4 md:block"><p className="truncate text-xs font-semibold">{auth.user?.email}</p><button onClick={async () => { await auth.logout(); navigate("/account"); }} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-[#75877e] hover:text-[#123a35]"><LogOut className="h-3.5 w-3.5" /> Sign out</button></div>
    </aside>
    <main className="min-w-0 flex-1">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d9ded6] bg-[#fffdf8] px-5 py-5 sm:px-8"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#52645b]">TripsForge / Admin</p><h1 className="mt-1 font-display text-3xl">{heading}</h1></div><div className="flex items-center gap-2"><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-full border border-[#d8ded6] bg-white px-4 py-2.5 text-xs font-bold"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh</button><a href="/" className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-4 py-2.5 text-xs font-bold text-white">View site <ArrowUpRight className="h-3.5 w-3.5" /></a></div></header>
      <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
        {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#e8c9bc] bg-[#fff3ed] p-3 text-sm text-[#9a4632]"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}<button className="ml-auto" onClick={() => setError("")}><X className="h-4 w-4" /></button></div>}
        {notice && <div className="flex items-center gap-2 rounded-xl border border-[#d2dfd0] bg-[#eef5eb] p-3 text-sm text-[#315d46]"><Check className="h-4 w-4" />{notice}<button className="ml-auto" onClick={() => setNotice("")}><X className="h-4 w-4" /></button></div>}
        {section === "overview" && <><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metricCards.map(metric => <div key={metric.label} className="rounded-2xl border border-[#dce0d7] bg-[#fffdf8] p-5"><p className="text-xs font-semibold text-[#71857b]">{metric.label}</p><p className="mt-3 font-display text-4xl tabular-nums">{number(metric.value)}</p><p className="mt-2 text-xs text-[#71857b]">{metric.note}</p></div>)}</div><div className="grid gap-5 xl:grid-cols-2"><section className="rounded-2xl border border-[#dce0d7] bg-[#fffdf8] p-5"><div className="flex items-center justify-between"><h2 className="font-display text-xl">Recent accounts</h2><button onClick={() => setSection("users")} className="text-xs font-bold text-[#52645b]">View users <ChevronRight className="inline h-3 w-3" /></button></div>{users.slice(0,5).map(u => <div key={u.user_id} className="flex items-center justify-between gap-3 border-b border-[#e8e9e1] py-3 last:border-0"><span className="truncate text-sm font-semibold">{u.email ?? "No email"}</span><span className="shrink-0 text-xs text-[#71857b]">{date(u.created_at)}</span></div>)}</section><section className="rounded-2xl border border-[#dce0d7] bg-[#fffdf8] p-5"><div className="flex items-center justify-between"><h2 className="font-display text-xl">Latest platform changes</h2><button onClick={() => setSection("audit")} className="text-xs font-bold text-[#52645b]">Audit log <ChevronRight className="inline h-3 w-3" /></button></div>{audit.slice(0,5).map(a => <div key={a.id} className="flex items-center justify-between gap-3 border-b border-[#e8e9e1] py-3 last:border-0"><span className="truncate text-sm font-semibold">{a.action} · {a.table_name}</span><span className="shrink-0 text-xs text-[#71857b]">{date(a.created_at)}</span></div>)}</section></div></>}
        {section === "users" && <><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[#71857b]">Account directory · read-only here. Account suspension and password resets require a trusted server-side Auth Admin endpoint.</p><Search className="h-4 w-4 text-[#71857b]" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search email or account ID" className={`${inputClass} max-w-sm`} /></div><DataTable headers={["Account","Joined","Last active","Saved trips"]}>{filteredUsers.map(u => <tr key={u.user_id} className="border-t border-[#e6e8df]"><td className="px-4 py-3"><p className="font-semibold">{u.email ?? "Email unavailable"}</p><p className="mt-1 max-w-[250px] truncate font-mono text-[10px] text-[#7b8c83]">{u.user_id}</p></td><td className="px-4 py-3">{date(u.created_at)}</td><td className="px-4 py-3">{date(u.last_sign_in_at)}</td><td className="px-4 py-3 tabular-nums">{number(u.saved_trip_count)}</td></tr>)}</DataTable></>}
        {section === "trips" && <><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[#71857b]">Moderate saved trips. Itinerary payloads are not loaded into this list.</p><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search title, destination, owner" className={`${inputClass} max-w-sm`} /></div><DataTable headers={["Trip","Owner","Dates","Budget","Visibility"]}>{filteredTrips.map(t => <tr key={t.trip_id} className="border-t border-[#e6e8df]"><td className="px-4 py-3"><p className="font-semibold">{t.title}</p><p className="text-xs text-[#71857b]">{t.destination}</p></td><td className="px-4 py-3 text-xs">{t.owner_email ?? t.owner_id}</td><td className="px-4 py-3 text-xs">{date(t.start_date)} - {date(t.end_date)}</td><td className="px-4 py-3 text-xs font-semibold">{money(t.budget)}</td><td className="px-4 py-3"><button onClick={async () => { const { error: e } = await supabase.rpc("platform_admin_set_trip_visibility", { target_trip_id: t.trip_id, make_public: !t.is_public }); if (e) setError(userFacingError(e, "Trip visibility could not be updated. Please try again.")); else { setNotice("Trip visibility updated."); await load(); } }} className={`rounded-full px-3 py-1.5 text-xs font-bold ${t.is_public ? "bg-[#fff0e5] text-[#a35426]" : "bg-[#eaf2e9] text-[#3b6a4c]"}`}>{t.is_public ? "Public" : "Private"}</button></td></tr>)}</DataTable></>}
        {section === "routes" && <><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[#71857b]">Edit route catalogue content and publication state. Changes are recorded in the audit log.</p><div className="flex gap-2"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search routes" className={`${inputClass} max-w-xs`} /><button onClick={() => setDraft({ slug: "", name: "", continent: "Asia", country: "", region: "", start_destination: "", end_destination: "", intermediate_stops: [], duration_days: 5, travel_category: "Culture & discovery", budget_min: 0, budget_max: 0, travel_styles: [], photo_url: "", overview: "", highlights: [], published: false, is_sample: false, sort_order: routes.length + 1, route_kind: "multi_city", primary_transport: "mixed", recommended_transports: [] })} className="shrink-0 rounded-full bg-[#123a35] px-4 py-2.5 text-xs font-bold text-white">+ Add route</button></div></div><DataTable headers={["Route","Country / region","Length","Publication","Actions"]}>{filteredRoutes.map(r => <tr key={r.id} className="border-t border-[#e6e8df]"><td className="px-4 py-3"><p className="font-semibold">{r.name}</p><p className="text-[10px] text-[#71857b]">{r.slug}</p></td><td className="px-4 py-3 text-xs">{r.country} · {r.region}</td><td className="px-4 py-3 text-xs">{r.duration_days} days</td><td className="px-4 py-3"><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${r.published ? "bg-[#eaf2e9] text-[#3b6a4c]" : "bg-[#fff0e5] text-[#a35426]"}`}>{r.published ? "Published" : "Draft"}</span></td><td className="px-4 py-3"><div className="flex gap-2"><button onClick={() => setDraft({ ...r })} className="rounded-full border border-[#d8ded6] px-3 py-1.5 text-xs font-bold">Edit</button><button onClick={() => void deleteRoute(r)} aria-label={`Delete ${r.name}`} className="grid h-8 w-8 place-items-center rounded-full text-[#a35426] hover:bg-[#fff0e5]"><Trash2 className="h-3.5 w-3.5" /></button></div></td></tr>)}</DataTable>{draft && <RouteEditor draft={draft} setDraft={setDraft} onSave={saveRoute} saving={saving} onClose={() => setDraft(null)} />}</>}
        {section === "features" && <><div className="flex items-center justify-between gap-3"><p className="text-sm text-[#71857b]">Admin-controlled flags. A flag changes the product only where application code reads it.</p><button onClick={() => setNewFlag(v => !v)} className="rounded-full bg-[#123a35] px-4 py-2.5 text-xs font-bold text-white">+ New flag</button></div>{newFlag && <section className="grid gap-3 rounded-2xl border border-[#dce0d7] bg-white p-4 sm:grid-cols-2"><Field label="Flag key"><input className={inputClass} value={flagDraft.key} onChange={e => setFlagDraft(v => ({ ...v, key: e.target.value }))} placeholder="feature.new-search" /></Field><Field label="Label"><input className={inputClass} value={flagDraft.label} onChange={e => setFlagDraft(v => ({ ...v, label: e.target.value }))} /></Field><Field label="Description"><input className={inputClass} value={flagDraft.description} onChange={e => setFlagDraft(v => ({ ...v, description: e.target.value }))} /></Field><div className="flex items-center gap-3"><input type="checkbox" checked={flagDraft.enabled} onChange={e => setFlagDraft(v => ({ ...v, enabled: e.target.checked }))} /><span className="text-sm">Enabled</span><button onClick={() => void createFlag()} className="ml-auto rounded-full bg-[#123a35] px-4 py-2 text-xs font-bold text-white">Create</button></div></section>}<div className="space-y-3">{flags.map(f => <section key={f.key} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#dce0d7] bg-[#fffdf8] p-5"><div><p className="font-semibold">{f.label}</p><p className="mt-1 text-xs text-[#71857b]">{f.description}</p><p className="mt-2 font-mono text-[10px] text-[#89988f]">{f.key}</p></div><button onClick={() => void toggleFlag(f)} className={`rounded-full px-4 py-2 text-xs font-bold ${f.enabled ? "bg-[#eaf2e9] text-[#3b6a4c]" : "bg-[#e8e9e1] text-[#687d73]"}`}>{f.enabled ? "Enabled · turn off" : "Disabled · turn on"}</button></section>)}</div></>}
        {section === "settings" && <><p className="text-sm text-[#71857b]">Settings are stored as JSON values. Avoid storing secrets here; use environment variables or a secrets manager.</p><div className="space-y-3">{settings.map(s => <SettingEditor key={s.key} setting={s} onSave={saveSetting} />)}</div></>}
        {section === "audit" && <><p className="text-sm text-[#71857b]">Security and content change history. Audit entries are generated by database triggers.</p><DataTable headers={["Action","Area","Record","Actor","Time"]}>{audit.map(a => <tr key={a.id} className="border-t border-[#e6e8df]"><td className="px-4 py-3 text-xs font-bold uppercase">{a.action}</td><td className="px-4 py-3 text-sm">{a.table_name}</td><td className="px-4 py-3 font-mono text-xs">{a.record_id ?? "-"}</td><td className="px-4 py-3 text-xs">{a.actor_email ?? a.actor_user_id ?? "System"}</td><td className="px-4 py-3 text-xs">{date(a.created_at)}</td></tr>)}</DataTable></>}
        {loading && <p className="flex items-center gap-2 text-xs text-[#71857b]"><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Refreshing platform data…</p>}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d9ded6] pt-4 text-[10px] text-[#819188]"><span>TripsForge private administration</span><span>Access is verified by Supabase RLS and admin RPCs</span></footer>
      </div>
    </main>
  </div>;
}

function DataTable({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return <div className="overflow-x-auto rounded-2xl border border-[#dce0d7] bg-[#fffdf8]"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-[#eef0e8] text-[10px] uppercase tracking-[.1em] text-[#6b7f75]"><tr>{headers.map(h => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

function RouteEditor({ draft, setDraft, onSave, saving, onClose }: { draft: RouteRow; setDraft: (value: RouteRow | null) => void; onSave: () => void; saving: boolean; onClose: () => void }) {
  const set = (key: string, value: unknown) => setDraft({ ...draft, [key]: value });
  const textArray = (value: unknown) => Array.isArray(value) ? value.join(", ") : "";
  const fields: [string,string][] = [["name","Route name"],["slug","Slug"],["continent","Continent"],["country","Country"],["region","Region"],["start_destination","Start"],["end_destination","End"],["travel_category","Category"],["photo_url","Image URL"],["overview","Overview"]];
  return <div className="fixed inset-0 z-50 overflow-y-auto bg-[#102b26]/50 p-3 backdrop-blur-sm sm:p-6"><section className="mx-auto my-3 max-w-3xl rounded-3xl border border-[#dce0d7] bg-[#fffdf8] p-5 shadow-2xl sm:p-7"><header className="flex items-center justify-between"><div><p className="text-xs font-medium text-[#52645b]">Catalogue editor</p><h2 className="mt-1 font-display text-2xl">{draft.id ? "Edit route" : "Create route"}</h2></div><button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full hover:bg-[#eef0e8]"><X className="h-4 w-4" /></button></header><div className="mt-5 grid gap-3 sm:grid-cols-2">{fields.map(([key,label]) => <Field key={key} label={label}><input className={inputClass} value={draft[key] ?? ""} onChange={e => set(key,e.target.value)} /></Field>)}<Field label="Duration (days)"><input type="number" min="1" className={inputClass} value={draft.duration_days ?? 1} onChange={e => set("duration_days",Number(e.target.value))} /></Field><Field label={`Budget minimum (${String(draft.budget_currency ?? "INR").toUpperCase()})`}><input type="number" min="0" className={inputClass} value={draft.budget_min ?? 0} onChange={e => set("budget_min",Number(e.target.value))} /></Field><Field label={`Budget maximum (${String(draft.budget_currency ?? "INR").toUpperCase()})`}><input type="number" min="0" className={inputClass} value={draft.budget_max ?? 0} onChange={e => set("budget_max",Number(e.target.value))} /></Field><Field label="Budget source currency"><TripsForgePicker title="Budget currency" ariaLabel="Budget source currency" value={String(draft.budget_currency ?? "INR")} options={["INR","USD","EUR","GBP","JPY","NZD","AUD","CAD","CHF","SGD","AED"].map(v => ({ value: v, label: v }))} onChange={v => set("budget_currency", v)} className={`${inputClass} flex items-center justify-between gap-2 text-left`} /></Field><Field label="Sort order"><input type="number" className={inputClass} value={draft.sort_order ?? 0} onChange={e => set("sort_order",Number(e.target.value))} /></Field><Field label="Stops (comma-separated)"><input className={inputClass} value={textArray(draft.intermediate_stops)} onChange={e => set("intermediate_stops",e.target.value.split(",").map(v => v.trim()).filter(Boolean))} /></Field><Field label="Travel styles (comma-separated)"><input className={inputClass} value={textArray(draft.travel_styles)} onChange={e => set("travel_styles",e.target.value.split(",").map(v => v.trim()).filter(Boolean))} /></Field><Field label="Highlights (comma-separated)"><input className={inputClass} value={textArray(draft.highlights)} onChange={e => set("highlights",e.target.value.split(",").map(v => v.trim()).filter(Boolean))} /></Field><Field label="Primary transport"><TripsForgePicker title="Primary transport" ariaLabel="Primary transport" value={String(draft.primary_transport ?? "mixed")} options={["mixed","car","train","flight","bus","ferry"].map(v => ({ value: v, label: v }))} onChange={v => set("primary_transport", v)} className={`${inputClass} flex items-center justify-between gap-2 text-left capitalize`} /></Field><Field label="Route type"><TripsForgePicker title="Route type" ariaLabel="Route type" value={String(draft.route_kind ?? "multi_city")} options={[{ value: "multi_city", label: "Multi-city" }, { value: "road_trip", label: "Road trip" }]} onChange={v => set("route_kind", v)} className={`${inputClass} flex items-center justify-between gap-2 text-left`} /></Field><Field label="Recommended transport (comma-separated)"><input className={inputClass} value={textArray(draft.recommended_transports)} onChange={e => set("recommended_transports",e.target.value.split(",").map(v => v.trim()).filter(Boolean))} /></Field></div><div className="mt-4 flex flex-wrap gap-4 rounded-xl bg-[#f0f2ea] p-3 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(draft.published)} onChange={e => set("published",e.target.checked)} /> Published</label><label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(draft.is_sample)} onChange={e => set("is_sample",e.target.checked)} /> Sample route</label></div><div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className="rounded-full border border-[#d8ded6] px-4 py-2.5 text-xs font-bold">Cancel</button><button disabled={saving} onClick={() => void onSave()} className="inline-flex items-center gap-2 rounded-full bg-[#123a35] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"><Save className="h-3.5 w-3.5" />{saving ? "Saving…" : "Save route"}</button></div></section></div>;
}

function SettingEditor({ setting, onSave }: { setting: SettingRow; onSave: (setting: SettingRow, raw: string) => Promise<void> }) {
  const [raw, setRaw] = useState(() => JSON.stringify(setting.value));
  const [busy, setBusy] = useState(false);
  useEffect(() => setRaw(JSON.stringify(setting.value)), [setting.value]);
  return <section className="grid gap-3 rounded-2xl border border-[#dce0d7] bg-[#fffdf8] p-5 sm:grid-cols-[1fr_1.2fr_auto] sm:items-center"><div><p className="font-semibold">{setting.label}</p><p className="mt-1 text-xs text-[#71857b]">{setting.description}</p><p className="mt-2 font-mono text-[10px] text-[#89988f]">{setting.key}</p></div><input value={raw} onChange={e => setRaw(e.target.value)} className={inputClass} /><button disabled={busy} onClick={async () => { setBusy(true); await onSave(setting,raw); setBusy(false); }} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#123a35] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"><Save className="h-3.5 w-3.5" />Save</button></section>;
}
