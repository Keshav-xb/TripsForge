import { ArrowLeft, ArrowRight, Check, Clock3, Coins, GitCompareArrows, History, Plane, RotateCcw, Save, Trash2, UsersRound } from "lucide-react";
import { setPageSEO } from "@/lib/seo";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { useTrip } from "@/contexts/TripContext";
import { formatCurrency } from "@/lib/currency";
import { formatDateRange, INDIAN_DESTINATIONS } from "@/lib/tripData";
import { defaultSimulatorControls, parseScenarioInstruction, simulateTrip, type SimulatorControls, type SimulatorResult } from "@/lib/tripSimulator";
import { trpc } from "@/lib/trpc";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type SavedScenario = { id: string; name: string; result: SimulatorResult };
const historyKey = (destination: string) => `tripsforge-simulator:${destination}`;
const transportOptions = [
  { value: "flight", label: "Flight", detail: "Faster, higher estimate" },
  { value: "train", label: "Train", detail: "Balanced ground option" },
  { value: "bus", label: "Bus", detail: "Lowest transport estimate" },
  { value: "car", label: "Car", detail: "Flexible road movement" },
] as const;
const styleOptions = ["Backpacking", "Budget", "Balanced", "Comfortable", "Luxury"] as const;

export default function Simulator() {
  useEffect(() => setPageSEO({
    title: "Trip Budget Simulator | TripsForge",
    description: "Compare travel budget scenarios for your TripsForge journey.",
    path: "/simulator",
    indexable: false,
  }), []);

  const { trip, updateTrip } = useTrip();
  const currency = trip.plan.currency || "INR";
  const formatMoney = (amount: number) => formatCurrency(amount, currency);

  const [controls, setControls] = useState<SimulatorControls>(() => defaultSimulatorControls(trip));
  const [result, setResult] = useState<SimulatorResult>(() => simulateTrip(trip, defaultSimulatorControls(trip)));
  const [instruction, setInstruction] = useState("");
  const [scenarioName, setScenarioName] = useState("My new scenario");
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => {
    try { return JSON.parse(localStorage.getItem(historyKey(trip.destination.name)) ?? "[]") as SavedScenario[]; }
    catch { return []; }
  });
  const [isInterpreting, setIsInterpreting] = useState(false);
  const interpret = trpc.simulator.interpret.useMutation();
  const simulated = result.simulated;
  const totalDelta = simulated.budget.total - result.original.budget.total;
  const dayDelta = simulated.days.length - result.original.days.length;
  const updateControl = <K extends keyof SimulatorControls>(key: K, value: SimulatorControls[K]) =>
    setControls(current => ({ ...current, [key]: value }));

  const runSimulation = (nextControls = controls) => setResult(simulateTrip(trip, nextControls));
  const reset = () => {
    const next = defaultSimulatorControls(trip);
    setControls(next);
    setResult(simulateTrip(trip, next));
    setInstruction("");
  };

  const applyInstruction = async () => {
    if (!instruction.trim()) return;
    setIsInterpreting(true);
    try {
      const interpreted = await interpret.mutateAsync({
        instruction,
        currentDestination: trip.destination.name,
        currentStyle: trip.plan.travelStyle,
      });
      const next: SimulatorControls = {
        ...controls,
        ...(interpreted.budgetDelta ? { budgetDelta: interpreted.budgetDelta } : {}),
        ...(interpreted.dayDelta ? { dayDelta: interpreted.dayDelta } : {}),
        ...(interpreted.destination ? { destination: interpreted.destination } : {}),
        ...(interpreted.transportation ? { transportation: interpreted.transportation } : {}),
        ...(interpreted.travelStyle ? { travelStyle: interpreted.travelStyle } : {}),
      };
      setControls(next);
      runSimulation(next);
    } catch {
      const parsed = parseScenarioInstruction(instruction, trip);
      const next = { ...controls, ...parsed };
      setControls(next);
      runSimulation(next);
    } finally {
      setIsInterpreting(false);
    }
  };

  const saveScenario = () => {
    const saved = { id: crypto.randomUUID(), name: scenarioName.trim() || "Untitled scenario", result };
    const next = [saved, ...savedScenarios].slice(0, 8);
    setSavedScenarios(next);
    localStorage.setItem(historyKey(trip.destination.name), JSON.stringify(next));
  };
  const deleteScenario = (id: string) => {
    const next = savedScenarios.filter(scenario => scenario.id !== id);
    setSavedScenarios(next);
    localStorage.setItem(historyKey(trip.destination.name), JSON.stringify(next));
  };
  const renameScenario = (scenario: SavedScenario) => {
    const name = window.prompt("Rename scenario", scenario.name)?.trim();
    if (!name) return;
    const next = savedScenarios.map(item => (item.id === scenario.id ? { ...item, name } : item));
    setSavedScenarios(next);
    localStorage.setItem(historyKey(trip.destination.name), JSON.stringify(next));
  };
  const applyToTrip = () => {
    if (!window.confirm("Apply this simulated itinerary to your current trip? Your original trip will be replaced in this session.")) return;
    updateTrip(simulated);
    window.location.href = "/itinerary";
  };

  const comparisons = useMemo(() => [
    { label: "Estimated total", original: formatMoney(result.original.budget.total), simulated: formatMoney(simulated.budget.total), icon: <Coins className="h-4 w-4" /> },
    { label: "Route length", original: `${result.original.days.length} days`, simulated: `${simulated.days.length} days`, icon: <Clock3 className="h-4 w-4" /> },
    { label: "Travel movement", original: `${result.original.totalDistance} km`, simulated: `${simulated.totalDistance} km`, icon: <Plane className="h-4 w-4" /> },
    { label: "Travellers", original: `${result.original.plan.adults + result.original.plan.children}`, simulated: `${simulated.plan.adults + simulated.plan.children}`, icon: <UsersRound className="h-4 w-4" /> },
  ], [currency, result.original, simulated]);

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#202b28]">
      <SiteHeader />
      <main className="mx-auto max-w-[1440px] px-5 pb-16 pt-6 lg:px-10 lg:pt-8">
        <Link href="/itinerary" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52645b] transition-colors hover:text-[#17312b]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to itinerary
        </Link>

        <section className="mt-4 border-b border-[#202b28]/12 pb-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <h1 className="font-display text-4xl tracking-[-.045em] text-[#17312b] sm:text-5xl">
                Test trip scenarios
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm leading-6 text-[#52645b] sm:text-base">
                Adjust budget, trip length, pace, or transport mode and compare trade-offs side by side before updating your plan.
              </p>
            </div>
            <div className="shrink-0 rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] px-5 py-3.5 text-sm">
              <p className="text-xs font-medium text-[#66766e]">Active trip</p>
              <p className="mt-0.5 font-display text-xl text-[#17312b]">{trip.destination.name}</p>
              <p className="text-xs text-[#52645b]">{formatDateRange(trip.plan.startDate, trip.plan.endDate)} · {trip.days.length} days</p>
            </div>
          </div>
        </section>

        <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section className="space-y-6">
            <div className="rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] p-5 sm:p-7">
              <h2 className="font-display text-2xl tracking-[-.035em] text-[#17312b]">Adjust parameters</h2>

              <div className="mt-6 grid gap-6">
                <div className="grid gap-2 text-sm font-medium text-[#202b28]">
                  <span>Destination</span>
                  <Select value={controls.destination} onValueChange={value => updateControl("destination", value)}>
                    <SelectTrigger className="h-11 w-full rounded-lg border-[#202b28]/16 bg-[#faf9f6] px-3.5 text-sm font-medium text-[#202b28] shadow-none focus:ring-2 focus:ring-[#17312b]/25">
                      <SelectValue placeholder="Choose a destination" />
                    </SelectTrigger>
                    <SelectContent className="z-[1300] max-h-72 rounded-xl border-[#202b28]/12 bg-[#fdfcf9] text-[#202b28] shadow-xl">
                      {INDIAN_DESTINATIONS.map(destination => (
                        <SelectItem value={destination.name} key={destination.name}>
                          {destination.name}, {destination.region}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm font-medium">
                    <span>Budget adjustment</span>
                    <span className={`font-semibold tabular-nums ${controls.budgetDelta >= 0 ? "text-[#2c6b4f]" : "text-[#9f3a2b]"}`}>
                      {controls.budgetDelta >= 0 ? "+" : "−"}{formatMoney(Math.abs(controls.budgetDelta))}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-10000"
                    max="15000"
                    step="500"
                    value={controls.budgetDelta}
                    onChange={event => {
                      const next = { ...controls, budgetDelta: Number(event.target.value) };
                      setControls(next);
                      runSimulation(next);
                    }}
                    className="mt-3 w-full accent-[#17312b]"
                  />
                  <div className="mt-1 flex justify-between text-xs text-[#66766e]">
                    <span>−{formatMoney(10000)}</span>
                    <span>+{formatMoney(15000)}</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm font-medium">
                    <span>Trip duration</span>
                    <span className="tabular-nums text-[#52645b]">
                      {controls.dayDelta >= 0 ? "+" : "−"}{Math.abs(controls.dayDelta)} day{Math.abs(controls.dayDelta) === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...controls, dayDelta: Math.max(-3, controls.dayDelta - 1) };
                        setControls(next);
                        runSimulation(next);
                      }}
                      className="grid h-10 w-10 place-items-center rounded-lg border border-[#202b28]/16 bg-[#faf9f6] text-lg hover:border-[#17312b]"
                    >
                      −
                    </button>
                    <div className="flex-1 rounded-lg bg-[#efeee8] px-4 py-2.5 text-center text-sm font-semibold tabular-nums text-[#17312b]">
                      {simulated.days.length} days simulated
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...controls, dayDelta: Math.min(5, controls.dayDelta + 1) };
                        setControls(next);
                        runSimulation(next);
                      }}
                      className="grid h-10 w-10 place-items-center rounded-lg bg-[#17312b] text-lg text-[#faf9f6] hover:bg-[#24483f]"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium">Transportation</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {transportOptions.map(option => (
                      <button
                        type="button"
                        key={option.value}
                        onClick={() => {
                          const next = { ...controls, transportation: option.value };
                          setControls(next);
                          runSimulation(next);
                        }}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          controls.transportation === option.value
                            ? "border-[#17312b] bg-[#17312b] text-[#faf9f6]"
                            : "border-[#202b28]/12 bg-[#faf9f6] hover:border-[#17312b]/45"
                        }`}
                      >
                        <span className="block text-sm font-semibold">{option.label}</span>
                        <span className={`mt-0.5 block text-xs ${controls.transportation === option.value ? "text-white/75" : "text-[#66766e]"}`}>
                          {option.detail}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium">Travel style</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {styleOptions.map(style => (
                      <button
                        type="button"
                        key={style}
                        onClick={() => {
                          const next = { ...controls, travelStyle: style };
                          setControls(next);
                          runSimulation(next);
                        }}
                        className={`rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                          controls.travelStyle === style
                            ? "border-[#17312b] bg-[#17312b] text-[#faf9f6]"
                            : "border-[#202b28]/14 bg-[#faf9f6] text-[#40534b] hover:border-[#17312b]"
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap justify-end gap-2 border-t border-[#202b28]/10 pt-5">
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center gap-1.5 rounded-md px-4 py-2.5 text-xs font-semibold text-[#52645b] hover:text-[#17312b]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
                <button
                  type="button"
                  onClick={() => runSimulation()}
                  className="inline-flex items-center gap-2 rounded-md bg-[#17312b] px-5 py-2.5 text-xs font-semibold text-[#faf9f6] hover:bg-[#24483f]"
                >
                  <GitCompareArrows className="h-3.5 w-3.5" /> Update comparison <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#202b28]/12 bg-[#f3f1ea] p-5 sm:p-6">
              <h2 className="font-display text-xl text-[#17312b]">Describe a change</h2>
              <p className="mt-1 text-sm leading-6 text-[#52645b]">
                For example: “Increase budget by {formatMoney(5000)}, add two days, and switch to flights.”
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  value={instruction}
                  onChange={event => setInstruction(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter") void applyInstruction();
                  }}
                  placeholder="Describe what you want to change…"
                  className="min-w-0 flex-1 rounded-md border border-[#202b28]/16 bg-[#fdfcf9] px-3.5 py-2.5 text-sm outline-none focus:border-[#17312b]"
                />
                <button
                  type="button"
                  onClick={() => void applyInstruction()}
                  disabled={isInterpreting || !instruction.trim()}
                  className="rounded-md bg-[#17312b] px-5 py-2.5 text-sm font-semibold text-[#faf9f6] disabled:opacity-50"
                >
                  {isInterpreting ? "Updating…" : "Run"}
                </button>
              </div>
              <p className="mt-2.5 text-xs text-[#66766e]">
                Estimates are for planning only. Always check live availability and fares before booking.
              </p>
            </div>
          </section>

          <aside className="space-y-5">
            <div className="rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] p-5 sm:p-6">
              <h2 className="font-display text-2xl tracking-[-.035em] text-[#17312b]">Comparison</h2>
              <div className="mt-4 divide-y divide-[#202b28]/10">
                {comparisons.map(item => (
                  <div className="py-3.5 first:pt-0 last:pb-0" key={item.label}>
                    <div className="flex items-center gap-2 text-xs font-medium text-[#52645b]">
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] text-[#66766e]">Original</p>
                        <p className="mt-0.5 font-display text-xl tabular-nums text-[#202b28]">{item.original}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#66766e]">Simulated</p>
                        <p className="mt-0.5 font-display text-xl tabular-nums text-[#17312b]">{item.simulated}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-lg bg-[#17312b] p-4 text-[#faf9f6]">
                <p className="text-xs font-medium text-white/75">
                  {totalDelta >= 0 ? "Added budget" : "Estimated savings"}
                </p>
                <p className="mt-1 font-display text-3xl tabular-nums">
                  {totalDelta >= 0 ? "+" : "−"}{formatMoney(Math.abs(totalDelta))}
                </p>
                <p className="mt-1 text-xs text-white/70">
                  {dayDelta === 0
                    ? "Same trip length"
                    : `${Math.abs(dayDelta)} day${Math.abs(dayDelta) === 1 ? "" : "s"} ${dayDelta > 0 ? "added" : "removed"}`}{" "}
                  · fit score {simulated.score}/100
                </p>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={applyToTrip}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#17312b] px-4 py-2.5 text-sm font-semibold text-[#faf9f6] hover:bg-[#24483f]"
                >
                  <Check className="h-4 w-4" /> Apply to trip
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="grid h-10 w-10 place-items-center rounded-md border border-[#202b28]/16 text-[#52645b] hover:border-[#17312b] hover:text-[#17312b]"
                  aria-label="Reset simulator"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#202b28]/12 bg-[#fdfcf9] p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl text-[#17312b]">Saved scenarios</h2>
                <History className="h-4 w-4 text-[#66766e]" />
              </div>
              <div className="mt-4 grid gap-2">
                {savedScenarios.length === 0 ? (
                  <p className="rounded-lg bg-[#efeee8] p-3 text-xs text-[#52645b]">
                    Save a scenario to compare it later.
                  </p>
                ) : (
                  savedScenarios.map(scenario => (
                    <div className="flex items-center gap-2 rounded-lg border border-[#202b28]/10 p-3" key={scenario.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setControls(scenario.result.controls);
                          setResult(scenario.result);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block truncate text-sm font-semibold text-[#202b28]">{scenario.name}</span>
                        <span className="mt-0.5 block text-xs tabular-nums text-[#66766e]">
                          {formatMoney(scenario.result.simulated.budget.total)} · {scenario.result.simulated.days.length} days
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => renameScenario(scenario)}
                        className="text-xs font-semibold text-[#52645b] hover:text-[#17312b]"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteScenario(scenario.id)}
                        className="grid h-7 w-7 place-items-center rounded-md text-[#9f3a2b] hover:bg-[#f9ecea]"
                        aria-label={`Delete ${scenario.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-4 flex gap-2">
                <input
                  value={scenarioName}
                  onChange={event => setScenarioName(event.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-[#202b28]/16 bg-[#faf9f6] px-3 py-2 text-xs outline-none focus:border-[#17312b]"
                />
                <button
                  type="button"
                  onClick={saveScenario}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#17312b] px-3.5 py-2 text-xs font-semibold text-[#faf9f6]"
                >
                  <Save className="h-3 w-3" /> Save
                </button>
              </div>
            </div>
          </aside>
        </div>

        <p className="mt-8 text-xs leading-5 text-[#66766e]">
          Simulator outputs are planning estimates only — they do not guarantee live pricing, availability, travel time, or booking conditions.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
