import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Check, FileUp, Plus, X } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import SiteFooter from "@/components/SiteFooter";
import { getPreferredCurrency } from "@/lib/currency";
import { setPageSEO } from "@/lib/seo";

type Expense = { id: string; name: string; amount: string };
export const CUSTOM_BUDGET_STORAGE_KEY = "tripsforge-custom-budget-v1";
const defaults: Expense[] = [
  { id: "stay", name: "Stays", amount: "" },
  { id: "flights", name: "Flights", amount: "" },
  { id: "food", name: "Food & dining", amount: "" },
];

export type SavedCustomBudget = {
  currency: string;
  limit: string;
  expenses: Expense[];
  savedAt?: string;
};

export function readSavedCustomBudget(): SavedCustomBudget | null {
  try {
    const raw = localStorage.getItem(CUSTOM_BUDGET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCustomBudget>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      currency: typeof parsed.currency === "string" && parsed.currency ? parsed.currency : getPreferredCurrency(),
      limit: typeof parsed.limit === "string" ? parsed.limit : "",
      expenses: Array.isArray(parsed.expenses) && parsed.expenses.length > 0 ? parsed.expenses : defaults,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : undefined,
    };
  } catch {
    return null;
  }
}

export default function CustomBudget() {
  useEffect(() => {
    setPageSEO({
      title: "Custom Trip Budget | TripsForge",
      description: "Set and save your custom budget for stays, flights, and food.",
      path: "/custom-budget",
      indexable: false,
    });
  }, []);

  const [, navigate] = useLocation();
  const [currency, setCurrency] = useState<string>(() => getPreferredCurrency());
  const [limit, setLimit] = useState("");
  const [expenses, setExpenses] = useState<Expense[]>(defaults);
  const [message, setMessage] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const saved = readSavedCustomBudget();
    if (!saved) return;
    setCurrency(saved.currency);
    setLimit(saved.limit);
    setExpenses(saved.expenses);
  }, []);

  const total = useMemo(
    () => expenses.reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0),
    [expenses],
  );
  const money = (value: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(value);

  const saveBudget = (goBack = false) => {
    try {
      const payload: SavedCustomBudget = {
        currency,
        limit,
        expenses,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(CUSTOM_BUDGET_STORAGE_KEY, JSON.stringify(payload));
      setSavedNotice(true);
      setMessage("Custom budget saved. It will now appear in Journey Studio.");
      if (goBack) {
        navigate("/planner#trip-budget");
      }
    } catch {
      setMessage("Could not save in this browser. Check storage settings and try again.");
    }
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const raw = await file.text();
      let rows: Array<Record<string, unknown>>;
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(raw);
        rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.expenses) ? parsed.expenses : [];
      } else {
        const lines = raw.split(/\r?\n/).filter(Boolean);
        const headers = (lines.shift() ?? "")
          .replace(/^\uFEFF/, "")
          .split(",")
          .map(x => x.trim().toLowerCase());
        rows = lines.map(line =>
          Object.fromEntries(
            line
              .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
              .map((v, i) => [headers[i], v.trim().replace(/^"|"$/g, "")]),
          ),
        );
      }
      const next = rows.flatMap((row, index) => {
        const name = String(row.name ?? row.label ?? row.expense ?? "").trim();
        const amount = Number(row.amount ?? row.cost ?? row.price);
        return name && Number.isFinite(amount) && amount >= 0
          ? [{ id: `import-${Date.now()}-${index}`, name, amount: String(amount) }]
          : [];
      });
      if (!next.length) throw new Error("No valid rows. Include an expense name and amount.");
      setExpenses(current => [...current, ...next]);
      setSavedNotice(false);
      setMessage(`${next.length} expenses imported.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not import this file.");
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <button
          type="button"
          onClick={() => navigate("/planner#trip-budget")}
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-[#52645b] transition hover:text-[#17312b]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Journey Studio
        </button>

        <div className="border-b border-[#17312b]/14 pb-7">
          <h1 className="font-display text-4xl tracking-[-.035em] text-[#17312b] sm:text-5xl">
            Custom budget
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-7 text-[#52645b]">
            Set your spending limit for stays, flights, and food, then save it straight to your trip plan.
          </p>
        </div>

        <section className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_270px]">
          <div>
            <div className="flex flex-wrap items-end gap-5">
              <label className="grid min-w-[200px] flex-1 gap-2 text-sm font-semibold text-[#17312b]">
                Total trip limit
                <input
                  type="number"
                  min="0"
                  inputMode="decimal"
                  value={limit}
                  onChange={e => {
                    setLimit(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="Enter your target total"
                  className="h-12 w-full border-b border-[#17312b]/25 bg-transparent px-1 text-base font-medium outline-none focus:border-[#17312b]"
                />
              </label>

              <div className="grid min-w-[110px] gap-2 text-sm font-semibold text-[#17312b]">
                <span>Currency</span>
                <TripsForgePicker
                  title="Currency"
                  ariaLabel="Currency"
                  value={currency}
                  options={["INR", "USD", "EUR", "GBP", "AED", "SGD", "CAD", "AUD", "JPY", "THB", "IDR"].map(x => ({
                    value: x,
                    label: x,
                  }))}
                  onChange={val => {
                    setCurrency(val);
                    setSavedNotice(false);
                  }}
                  className="flex h-12 w-full items-center justify-between gap-2 border-b border-[#17312b]/25 bg-transparent px-1 text-sm font-semibold text-[#17312b]"
                />
              </div>
            </div>

            <div className="mt-10 flex items-center justify-between border-b border-[#17312b]/14 pb-3">
              <h2 className="font-display text-2xl text-[#17312b]">Breakdown</h2>
              <label className="cursor-pointer text-xs font-semibold text-[#52645b] hover:text-[#17312b]">
                <span className="inline-flex items-center gap-1.5">
                  <FileUp className="h-4 w-4" /> Import CSV / JSON
                </span>
                <input
                  type="file"
                  accept=".csv,.json,application/json,text/csv"
                  className="hidden"
                  onChange={e => void importFile(e.target.files?.[0])}
                />
              </label>
            </div>

            <div className="divide-y divide-[#17312b]/10 border-b border-[#17312b]/10">
              {expenses.map(item => (
                <div
                  key={item.id}
                  className="grid grid-cols-[minmax(0,1fr)_140px_32px] items-center gap-3 py-4"
                >
                  <input
                    aria-label="Expense name"
                    value={item.name}
                    onChange={e => {
                      setExpenses(current =>
                        current.map(x => (x.id === item.id ? { ...x, name: e.target.value } : x)),
                      );
                      setSavedNotice(false);
                    }}
                    className="min-w-0 border-0 bg-transparent text-sm font-semibold text-[#17312b] outline-none"
                  />
                  <input
                    aria-label={`${item.name} amount`}
                    type="number"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={item.amount}
                    onChange={e => {
                      setExpenses(current =>
                        current.map(x => (x.id === item.id ? { ...x, amount: e.target.value } : x)),
                      );
                      setSavedNotice(false);
                    }}
                    className="h-10 w-full border-b border-[#17312b]/20 bg-transparent px-1 text-right text-sm font-semibold tabular-nums text-[#17312b] outline-none focus:border-[#17312b]"
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => {
                      setExpenses(current => current.filter(x => x.id !== item.id));
                      setSavedNotice(false);
                    }}
                    className="grid h-8 w-8 place-items-center text-[#87978f] hover:text-[#17312b]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() =>
                  setExpenses(current => [
                    ...current,
                    { id: `expense-${Date.now()}`, name: "Custom item", amount: "" },
                  ])
                }
                className="inline-flex items-center gap-1.5 border-b border-[#17312b]/35 pb-0.5 text-sm font-semibold text-[#17312b]"
              >
                <Plus className="h-3.5 w-3.5" /> Add item
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpenses(defaults);
                  setLimit("");
                  setSavedNotice(false);
                }}
                className="pb-0.5 text-sm text-[#66766e] hover:text-[#17312b]"
              >
                Reset
              </button>
            </div>

            {message && (
              <p
                role="status"
                className={`mt-5 flex items-center gap-2 text-sm font-medium ${
                  savedNotice ? "text-[#245940]" : "text-[#52645b]"
                }`}
              >
                {savedNotice && <Check className="h-4 w-4" />}
                {message}
              </p>
            )}
          </div>

          <aside className="h-fit border-t border-[#17312b]/14 pt-6 md:sticky md:top-24 md:border-l md:border-t-0 md:pl-7 md:pt-0">
            <p className="text-sm font-medium text-[#52645b]">Planned total</p>
            <p className="mt-2 font-display text-4xl leading-none tabular-nums text-[#17312b]">
              {money(total)}
            </p>
            <p className="mt-3 text-sm text-[#52645b]">
              {limit && Number(limit) > 0
                ? total > Number(limit)
                  ? `${money(total - Number(limit))} over your limit`
                  : `${money(Number(limit) - total)} remaining`
                : "Add a total limit above to track headroom."}
            </p>

            <button
              type="button"
              onClick={() => saveBudget(true)}
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
            >
              <Check className="h-4 w-4" /> Save &amp; return
            </button>
            <button
              type="button"
              onClick={() => saveBudget(false)}
              className="mt-3 flex h-10 w-full items-center justify-center rounded-full border border-[#17312b]/20 text-xs font-semibold text-[#17312b] transition hover:border-[#17312b]"
            >
              Save only
            </button>
          </aside>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
