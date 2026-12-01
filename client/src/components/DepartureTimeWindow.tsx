import type { Dispatch, SetStateAction } from "react";
export type DepartureWindow = { allDay: boolean; start: string; end: string };
export const defaultDepartureWindow: DepartureWindow = { allDay: true, start: "06:00", end: "12:00" };
export function departureMatchesWindow(value: string | undefined, window: DepartureWindow) {
  if (window.allDay) return true;
  if (!value) return false;
  const clock = value.includes("T") ? value.split("T").pop()?.slice(0,5) : value.slice(0,5);
  const [hour, minute] = (clock ?? "").split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return false;
  const minutes = hour * 60 + minute;
  const start = Number(window.start.slice(0,2))*60 + Number(window.start.slice(3,5));
  const end = Number(window.end.slice(0,2))*60 + Number(window.end.slice(3,5));
  return start <= end ? minutes >= start && minutes <= end : minutes >= start || minutes <= end;
}
export function DepartureTimeWindow({ value, onChange }: { value: DepartureWindow; onChange: Dispatch<SetStateAction<DepartureWindow>> }) {
  return <section className="grid gap-3 rounded-2xl border border-[#123a35]/10 bg-[#f3f5ef] p-4 sm:col-span-2">
    <label className="flex items-center justify-between gap-3 text-sm font-bold"><span>Departure time</span><span className="flex items-center gap-2 text-xs font-semibold text-[#637e76]"><input type="checkbox" checked={value.allDay} onChange={e=>onChange(current=>({...current,allDay:e.target.checked}))} className="h-4 w-4 accent-[#123a35]"/> All day</span></label>
    {!value.allDay && <div className="grid grid-cols-2 gap-3"><label className="grid gap-1.5 text-xs font-semibold text-[#637e76]">From<input type="time" value={value.start} onChange={e=>onChange(current=>({...current,start:e.target.value}))} className="min-w-0 rounded-xl border border-[#123a35]/15 bg-white px-3 py-3 text-sm font-bold text-[#123a35]"/></label><label className="grid gap-1.5 text-xs font-semibold text-[#637e76]">Until<input type="time" value={value.end} onChange={e=>onChange(current=>({...current,end:e.target.value}))} className="min-w-0 rounded-xl border border-[#123a35]/15 bg-white px-3 py-3 text-sm font-bold text-[#123a35]"/></label></div>}
    <p className="text-[11px] leading-4 text-[#71857e]">{value.allDay?"Showing departures at any time of day.":"Only returned departures within this local-time window will be shown."}</p>
  </section>;
}
