import { useMemo, useState } from "react";
import {
  AirVent,
  Bath,
  BedDouble,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  ConciergeBell,
  Dumbbell,
  Luggage,
  ShieldCheck,
  Tv,
  Utensils,
  Waves,
  Wifi,
} from "lucide-react";
import { categorizeAmenity } from "./types";

function getAmenityIcon(label: string) {
  const l = label.toLowerCase();
  if (/wi-?fi|internet|wireless/.test(l)) return Wifi;
  if (/air condition|a\/c|climate|heating/.test(l)) return AirVent;
  if (/bath|shower|toilet|towel/.test(l)) return Bath;
  if (/breakfast|coffee|tea|cafe/.test(l)) return Coffee;
  if (/restaurant|dining|bar|kitchen|minibar/.test(l)) return Utensils;
  if (/front desk|reception|concierge|24-hour|housekeep/.test(l)) return ConciergeBell;
  if (/luggage|baggage|storage/.test(l)) return Luggage;
  if (/park|garage|valet|shuttle|transfer/.test(l)) return Car;
  if (/gym|fitness/.test(l)) return Dumbbell;
  if (/pool|spa|sauna|hot tub|jacuzzi/.test(l)) return Waves;
  if (/tv|television|cable/.test(l)) return Tv;
  if (/bed|linen|suite/.test(l)) return BedDouble;
  if (/safe|security/.test(l)) return ShieldCheck;
  return Check;
}

const PRIORITY_RE = [
  /free wi-?fi|wi-?fi|internet/i,
  /air condition/i,
  /private bathroom|bathroom|shower/i,
  /breakfast/i,
  /elevator|lift/i,
  /24-hour front desk|front desk|reception/i,
  /luggage storage/i,
  /laundry|dry clean/i,
  /parking|garage/i,
  /pool|spa|fitness|gym/i,
  /restaurant|bar|cafe/i,
  /airport shuttle|shuttle/i,
];

export function RoomAndAmenities({ amenities }: { amenities: string[] }) {
  const [showAll, setShowAll] = useState(false);

  const uniqueAmenities = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of amenities) {
      const clean = raw.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
    return out;
  }, [amenities]);

  const topAmenities = useMemo(() => {
    const picked: string[] = [];
    const used = new Set<string>();
    for (const re of PRIORITY_RE) {
      const match = uniqueAmenities.find(a => !used.has(a) && re.test(a));
      if (match) {
        picked.push(match);
        used.add(match);
      }
      if (picked.length >= 10) break;
    }
    for (const a of uniqueAmenities) {
      if (picked.length >= 10) break;
      if (!used.has(a)) {
        picked.push(a);
        used.add(a);
      }
    }
    return picked;
  }, [uniqueAmenities]);

  const groupedAll = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of uniqueAmenities) {
      const cat = categorizeAmenity(item);
      const list = map.get(cat) || [];
      list.push(item);
      map.set(cat, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [uniqueAmenities]);

  if (uniqueAmenities.length === 0) return null;

  const hasMore = uniqueAmenities.length > topAmenities.length;

  return (
    <section id="section-amenities" className="scroll-mt-28 border-b border-[#e4e2da] py-7">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#171d1b]">
          Amenities &amp; facilities
        </h2>
        <span className="text-[12.5px] text-[#5c6662] tabular-nums">
          {uniqueAmenities.length} confirmed
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {topAmenities.map(label => {
          const Icon = getAmenityIcon(label);
          return (
            <div key={label} className="flex items-center gap-2.5 text-[14px] text-[#171d1b]">
              <Icon className="h-4 w-4 shrink-0 text-[#1d4d40]" strokeWidth={1.65} />
              <span className="leading-snug">{label}</span>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setShowAll(v => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#e4e2da] bg-[#f6f5f0] px-4 text-[13.5px] font-medium text-[#171d1b] transition-colors hover:bg-[#ebf1ee]"
          >
            <span>
              {showAll
                ? "Hide full amenities list"
                : `Show all ${uniqueAmenities.length} amenities`}
            </span>
            {showAll ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showAll && (
            <div className="mt-4 grid gap-5 border-t border-[#e4e2da] pt-5 sm:grid-cols-2">
              {groupedAll.map(([category, items]) => (
                <div key={category}>
                  <h3 className="text-[13px] font-semibold text-[#171d1b]">{category}</h3>
                  <ul className="mt-2 space-y-1.5">
                    {items.map(item => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-[13px] leading-snug text-[#4b5552]"
                      >
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d4d40]"
                          strokeWidth={1.8}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
