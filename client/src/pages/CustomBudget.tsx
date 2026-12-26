import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, FileUp } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";
import SiteFooter from "@/components/SiteFooter";

type Expense = { id: string; name: string; amount: string };
const storageKey = "tripsforge-custom-budget-v1";
const defaults: Expense[] = [
  { id: "stay", name: "Accommodation", amount: "" },
  { id: "food", name: "Food & dining", amount: "" },
  { id: "local", name: "Local transport", amount: "" },
  { id: "activities", name: "Activities", amount: "" },
  { id: "other", name: "Other", amount: "" },
];

export default function CustomBudget() {
  const [, navigate] = useLocation();
  const [currency, setCurrency] = useState("USD");
  const [limit, setLimit] = useState("");
  const [expenses, setExpenses] = useState<Expense[]>(defaults);
  const [message, setMessage] = useState("");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const data = JSON.parse(saved) as { currency?: string; limit?: string; expenses?: Expense[] };
        if (data.currency) setCurrency(data.currency);
        if (data.limit) setLimit(data.limit);
        if (Array.isArray(data.expenses)) setExpenses(data.expenses);
      }
    } catch { /* Start with a clean budget if saved data is invalid. */ }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ currency, limit, expenses }));
    } catch { /* Ignore storage quota or private-mode errors. */ }
  }, [currency, limit, expenses]);
  const total = useMemo(() => expenses.reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0), [expenses]);
  const money = (value: number) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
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
        const headers = (lines.shift() ?? "").replace(/^\uFEFF/, "").split(",").map(x => x.trim().toLowerCase());
        rows = lines.map(line => Object.fromEntries(line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((v, i) => [headers[i], v.trim().replace(/^"|"$/g, "")])));
      }
      const next = rows.flatMap((row, index) => {
        const name = String(row.name ?? row.label ?? row.expense ?? "").trim();
        const amount = Number(row.amount ?? row.cost ?? row.price);
        return name && Number.isFinite(amount) && amount >= 0 ? [{ id: `import-${Date.now()}-${index}`, name, amount: String(amount) }] : [];
      });
      if (!next.length) throw new Error("No valid rows. Include an expense name and amount.");
      setExpenses(current => [...current, ...next]);
      setMessage(`${next.length} expenses imported.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not import this file."); }
  };
  return <div className="min-h-screen bg-[#fffdf8] text-[#123a35]"><SiteHeader/><main className="mx-auto max-w-4xl px-5 py-8 sm:py-12">
    <button type="button" onClick={() => navigate("/planner")} className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-[#71857e] hover:text-[#123a35]"><ArrowLeft className="h-4 w-4"/> Back to Journey Studio</button>
    <div className="border-b border-[#123a35]/15 pb-7"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#52645b]">TripsForge · Spending plan</p><h1 className="mt-3 font-display text-4xl tracking-tight sm:text-5xl">Custom budget</h1><p className="mt-3 max-w-xl text-sm leading-6 text-[#71857e]">Set your own trip limit and add only the costs that matter to you.</p></div>
    <section className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_260px]">
      <div>
        <div className="flex flex-wrap items-end justify-between gap-4"><label className="grid flex-1 gap-2 text-sm font-semibold">Total trip budget<input type="number" min="0" inputMode="decimal" value={limit} onChange={e=>setLimit(e.target.value)} placeholder="Enter your total limit" className="h-12 w-full rounded-xl border border-[#123a35]/20 bg-white px-4 text-base font-medium outline-none focus:border-[#17312b]"/></label><div className="grid min-w-[96px] gap-2 text-xs font-semibold text-[#71857e]"><span>Currency</span><TripsForgePicker title="Currency" ariaLabel="Currency" value={currency} options={["USD","INR","EUR","GBP","AED","SGD","CAD","AUD","JPY","THB","IDR","VND","CHF"].map(x=>({value:x,label:x}))} onChange={setCurrency} className="flex h-12 w-full items-center justify-between gap-2 rounded-xl border border-[#123a35]/20 bg-white px-3 text-sm font-semibold text-[#123a35]"/></div></div>
        <div className="mt-8 flex items-center justify-between border-b border-[#123a35]/15 pb-3"><h2 className="font-display text-2xl">Expenses</h2><label className="cursor-pointer text-xs font-bold text-[#52645b] hover:text-[#123a35]"><span className="inline-flex items-center gap-2"><FileUp className="h-4 w-4"/> Import CSV / JSON</span><input type="file" accept=".csv,.json,application/json,text/csv" className="hidden" onChange={e=>void importFile(e.target.files?.[0])}/></label></div>
        <div>{expenses.map(item=><div key={item.id} className="grid grid-cols-[minmax(0,1fr)_130px_28px] items-center gap-3 border-b border-[#123a35]/10 py-4"><input aria-label="Expense name" value={item.name} onChange={e=>setExpenses(current=>current.map(x=>x.id===item.id?{...x,name:e.target.value}:x))} className="min-w-0 border-0 bg-transparent text-sm font-medium outline-none"/><input aria-label={item.name+" amount"} type="number" min="0" inputMode="decimal" placeholder="Amount" value={item.amount} onChange={e=>setExpenses(current=>current.map(x=>x.id===item.id?{...x,amount:e.target.value}:x))} className="h-10 w-full rounded-lg border border-[#123a35]/15 bg-white px-3 text-sm outline-none focus:border-[#17312b]"/><button type="button" aria-label={"Remove "+item.name} onClick={()=>setExpenses(current=>current.filter(x=>x.id!==item.id))} className="text-lg text-[#9aaba4] hover:text-[#17312b]">×</button></div>)}</div>
        <div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={()=>setExpenses(current=>[...current,{id:`expense-${Date.now()}`,name:"New expense",amount:""}])} className="border-b border-[#123a35]/30 pb-1 text-sm font-semibold">+ Add expense</button><button type="button" onClick={()=>setExpenses(defaults)} className="pb-1 text-sm text-[#71857e] hover:text-[#123a35]">Reset list</button></div>
        {message && <p role="status" className="mt-4 text-sm text-[#58736b]">{message}</p>}
      </div>
      <aside className="h-fit border-t border-[#123a35]/15 pt-5 md:sticky md:top-8 md:border-l md:border-t-0 md:pl-6 md:pt-0"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#71857e]">Your total</p><p className="mt-2 font-display text-3xl tabular-nums">{money(total)}</p><p className="mt-2 text-xs text-[#71857e]">{limit && Number(limit)>0 ? total>Number(limit) ? `${money(total-Number(limit))} over your limit` : `${money(Number(limit)-total)} remaining` : "Set a total limit to track your spending."}</p><p className="mt-6 border-t border-[#123a35]/10 pt-4 text-xs leading-5 text-[#71857e]">Your entries are saved in this browser. Imported values are treated as being in the selected currency.</p><button type="button" onClick={()=>navigate("/planner")} className="mt-6 w-full border-b-2 border-[#17312b] py-3 text-left text-sm font-bold text-[#52645b]">Return to Journey Studio →</button></aside>
    </section>
  </main><SiteFooter/></div>;
}
