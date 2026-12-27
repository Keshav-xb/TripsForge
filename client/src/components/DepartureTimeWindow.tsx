import type { Dispatch, SetStateAction } from "react";
import { TripsForgePicker } from "@/components/ui/TripsForgePicker";

export type DepartureWindow = { allDay: boolean; start: string; end: string };
export const defaultDepartureWindow: DepartureWindow = { allDay: true, start: "06:00", end: "12:00" };

export function departureMatchesWindow(value: string | undefined, window: DepartureWindow) {
  if (window.allDay) return true;
  if (!value) return false;
  const clock = value.includes("T") ? value.split("T").pop()?.slice(0, 5) : value.slice(0, 5);
  const [hour, minute] = (clock ?? "").split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return false;
  const minutes = hour * 60 + minute;
  const start = Number(window.start.slice(0, 2)) * 60 + Number(window.start.slice(3, 5));
  const end = Number(window.end.slice(0, 2)) * 60 + Number(window.end.slice(3, 5));
  return start <= end ? minutes >= start && minutes <= end : minutes >= start || minutes <= end;
}

const PRESETS = [
  { value: "all", label: "Any time", start: "00:00", end: "23:59" },
  { value: "morning", label: "Morning (5 AM–12 PM)", start: "05:00", end: "12:00" },
  { value: "afternoon", label: "Afternoon (12–6 PM)", start: "12:00", end: "18:00" },
  { value: "evening", label: "Evening (6 PM–12 AM)", start: "18:00", end: "23:59" },
  { value: "redeye", label: "Overnight (12–5 AM)", start: "00:00", end: "05:00" },
] as const;

export function DepartureTimeWindow({
  value,
  onChange,
}: {
  value: DepartureWindow;
  onChange: Dispatch<SetStateAction<DepartureWindow>>;
}) {
  const activeKey = value.allDay
    ? "all"
    : PRESETS.find(p => p.value !== "all" && p.start === value.start && p.end === value.end)?.value ?? "all";

  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-[#52645b]">Departure time</span>
      <TripsForgePicker
        title="Departure time"
        ariaLabel="Departure time window"
        value={activeKey}
        options={PRESETS.map(p => ({ value: p.value, label: p.label }))}
        onChange={next => {
          if (next === "all") {
            onChange({ allDay: true, start: "06:00", end: "12:00" });
            return;
          }
          const preset = PRESETS.find(p => p.value === next);
          if (preset) onChange({ allDay: false, start: preset.start, end: preset.end });
        }}
        className="flex h-12 w-full items-center justify-between gap-2 border-b border-[#17312b]/20 bg-transparent px-1 text-sm font-semibold text-[#17312b] outline-none hover:border-[#17312b]"
      />
    </div>
  );
}
