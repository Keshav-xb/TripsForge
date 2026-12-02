import { useState } from "react";
import { CalendarDays, ChevronDown, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";

const localDateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const parseDate = (value: string) => {
  if (value.length !== 10 || value[4] !== "-" || value[7] !== "-") return undefined;
  const date = new Date(value + "T12:00:00");
  return localDateString(date) === value ? date : undefined;
};

export default function TransportDatePicker({ value, min, onChange, label = "Departure date", compact = false }: { value: string; min?: string; onChange: (value: string) => void; label?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const selected = parseDate(value);
  const draftDate = parseDate(draft);
  const minimum = parseDate(min ?? "");
  return <>
    <div className={compact ? "inline-flex" : "grid gap-2 text-sm font-bold"}>
      {!compact && <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-[#e6651b]" /> {label}</span>}
      <button type="button" onClick={() => { setDraft(value); setOpen(true); }} aria-label={`Choose ${label.toLowerCase()}`} aria-expanded={open} className={compact ? "inline-flex items-center gap-2 rounded-xl border border-[#123a35]/10 bg-white px-3 py-2 text-xs font-semibold text-[#31584e] hover:border-[#e6651b]/50" : "group flex min-h-[62px] w-full items-center gap-3 rounded-2xl border border-[#123a35]/15 bg-white px-4 text-left transition hover:border-[#e6651b]/50 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6651b]"}>
        <CalendarDays className={compact ? "h-4 w-4 text-[#e6651b]" : "h-5 w-5 shrink-0 text-[#d96b2b]"}/>
        <span className={compact ? "min-w-0" : "min-w-0 flex-1"}>{compact ? (selected ? selected.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}) : "Set date") : <><span className="block text-[10px] font-semibold uppercase tracking-[.14em] text-[#87958f]">{label}</span><span className="mt-0.5 block text-base font-bold text-[#123a35]">{selected ? selected.toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"}) : "Select a date"}</span></>}</span>
        {!compact && <ChevronDown className="h-4 w-4 shrink-0 text-[#71857e]"/>}
      </button>
    </div>
    {open && <div className="fixed inset-0 z-[1600] flex items-end justify-center bg-[#0c211d]/45 px-0 pt-8 backdrop-blur-[3px] sm:items-center sm:px-4" role="presentation" onClick={()=>setOpen(false)}>
      <section role="dialog" aria-modal="true" aria-label={`Choose ${label.toLowerCase()}`} className="w-full max-w-[420px] overflow-y-auto rounded-t-[28px] border border-[#123a35]/10 bg-[#fffdf8] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-[0_-12px_60px_rgba(12,33,29,.2)] sm:rounded-[28px] sm:pb-5" style={{maxHeight:"min(84dvh,680px)"}} onClick={event=>event.stopPropagation()}>
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#123a35]/15 sm:hidden"/>
        <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#8a9790]">TripsForge date</p><h2 className="mt-1 text-xl font-bold tracking-tight text-[#123a35]">{draftDate ? draftDate.toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"}) : "Choose a date"}</h2><p className="mt-1 text-xs font-medium text-[#8a9790]">Select your travel day</p></div><button type="button" onClick={()=>setOpen(false)} aria-label="Close calendar" className="grid h-9 w-9 place-items-center rounded-full border border-[#123a35]/10 bg-white"><X className="h-4 w-4"/></button></div>
        <div className="mt-4 rounded-2xl border border-[#123a35]/8 bg-white px-2 py-3"><Calendar mode="single" selected={draftDate} defaultMonth={draftDate ?? minimum} showOutsideDays={false} disabled={date=>!!minimum&&localDateString(date)<localDateString(minimum)} onSelect={date=>{if(date)setDraft(localDateString(date));}} className="mx-auto w-full [--cell-size:2.5rem] text-[#123a35]" classNames={{month:"flex flex-col w-full gap-3",month_caption:"flex items-center justify-center h-10 w-full px-10",caption_label:"text-[15px] font-bold text-[#123a35]",nav:"flex items-center gap-1 absolute top-0 inset-x-0 justify-between",button_previous:"h-9 w-9 rounded-full border border-[#123a35]/10 bg-[#f8f7f1] p-0 text-[#123a35]",button_next:"h-9 w-9 rounded-full border border-[#123a35]/10 bg-[#f8f7f1] p-0 text-[#123a35]",weekdays:"flex w-full gap-1",weekday:"flex-1 min-w-0 text-center text-[11px] font-semibold text-[#8a9790]",week:"flex w-full gap-1 mt-1",day:"relative flex-1 min-w-0 aspect-square p-0 text-center",day_button:"h-full w-full min-w-0 rounded-xl text-sm font-medium transition hover:bg-[#fbe9db] data-[selected-single=true]:!bg-[#123a35] data-[selected-single=true]:!text-white focus-visible:ring-2 focus-visible:ring-[#e6651b]",today:"!bg-[#fff0df] !text-[#a9571d] font-bold rounded-xl",outside:"invisible",disabled:"text-[#c8cec9] opacity-50"}}/></div>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#123a35]/10 pt-4"><button type="button" onClick={()=>{onChange("");setDraft("");setOpen(false);}} className="px-2 py-2 text-sm font-semibold text-[#71857e]">Clear date</button><button type="button" disabled={!draftDate||(minimum&&localDateString(draftDate)<localDateString(minimum))} onClick={()=>{if(draftDate){onChange(localDateString(draftDate));setOpen(false);}}} className="rounded-xl bg-[#123a35] px-6 py-3 text-sm font-bold text-white disabled:opacity-40">Confirm date</button></div>
      </section>
    </div>}
  </>;
}
