import { useMemo } from "react";
import {
  Baby,
  Ban,
  Car,
  Clock3,
  Coffee,
  CreditCard,
  Info,
  Mail,
  PawPrint,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { formatCancelDate, type HotelPolicyItem } from "./types";

function parseImportantInfoLines(raw?: string): string[] {
  if (!raw?.trim()) return [];
  const plain = raw
    .replace(/<\/(p|div|li|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return plain
    .split(/\n+/)
    .map(line => line.replace(/\s+/g, " ").trim())
    .filter(line => line.length > 0 && line.length <= 600);
}

function getPolicyIcon(label: string) {
  const l = label.toLowerCase();
  if (/check-?in|check-?out|time/.test(l)) return Clock3;
  if (/cancel|prepay|refund/.test(l)) return ShieldCheck;
  if (/child|extra bed|crib|age/.test(l)) return Baby;
  if (/breakfast|meal/.test(l)) return Coffee;
  if (/pet|animal/.test(l)) return PawPrint;
  if (/smok/.test(l)) return Ban;
  if (/park|garage|valet/.test(l)) return Car;
  if (/payment|card|cash|deposit/.test(l)) return CreditCard;
  return Info;
}

export function PoliciesSection({
  checkInTime,
  checkInUntil,
  checkOutTime,
  refundable,
  cancellationDeadline,
  boardLabel,
  phone,
  email,
  policies,
  importantInfoHtml,
}: {
  checkInTime?: string;
  checkInUntil?: string;
  checkOutTime?: string;
  refundable?: boolean;
  cancellationDeadline?: string;
  boardLabel?: string;
  phone?: string;
  email?: string;
  policies: HotelPolicyItem[];
  importantInfoHtml?: string;
}) {
  const rows = useMemo(() => {
    const list: Array<{ key: string; label: string; value: string }> = [];
    const seenLabels = new Set<string>();

    const addRow = (key: string, label: string, value?: string) => {
      const cleanVal = value?.trim();
      if (!cleanVal) return;
      const norm = label.toLowerCase();
      if (seenLabels.has(norm)) return;
      seenLabels.add(norm);
      list.push({ key, label, value: cleanVal });
    };

    if (checkInTime?.trim()) {
      const val = checkInUntil?.trim()
        ? `From ${checkInTime.trim()} until ${checkInUntil.trim()}`
        : `From ${checkInTime.trim()}`;
      addRow("check-in", "Check-in", val);
    }
    if (checkOutTime?.trim()) {
      addRow("check-out", "Check-out", `Until ${checkOutTime.trim()}`);
    }

    if (typeof refundable === "boolean") {
      const formattedDeadline = formatCancelDate(cancellationDeadline);
      const val = refundable
        ? formattedDeadline
          ? `Free cancellation until ${formattedDeadline}`
          : "Free cancellation available on this rate"
        : "Non-refundable on this selected rate";
      addRow("cancellation", "Cancellation & prepayment", val);
    }

    if (boardLabel?.trim()) {
      addRow("board", "Board & breakfast", boardLabel.trim());
    }

    for (const p of policies) {
      if (!p.label?.trim() || !p.value?.trim()) continue;
      addRow(p.key || p.label, p.label, p.value);
    }

    if (phone?.trim()) addRow("phone", "Property phone", phone.trim());
    if (email?.trim()) addRow("email", "Property email", email.trim());

    return list;
  }, [checkInTime, checkInUntil, checkOutTime, refundable, cancellationDeadline, boardLabel, policies, phone, email]);

  const notes = useMemo(() => parseImportantInfoLines(importantInfoHtml), [importantInfoHtml]);

  if (rows.length === 0 && notes.length === 0) return null;

  return (
    <section id="section-policies" className="scroll-mt-28 border-b border-[#e4e2da] py-7">
      <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#171d1b]">
        Policies &amp; stay details
      </h2>

      {rows.length > 0 && (
        <dl className="mt-4 divide-y divide-[#e4e2da] border-y border-[#e4e2da]">
          {rows.map(row => {
            const Icon =
              row.key === "phone"
                ? Phone
                : row.key === "email"
                  ? Mail
                  : getPolicyIcon(row.label);
            return (
              <div
                key={row.key}
                className="grid gap-1.5 py-3.5 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-4"
              >
                <dt className="flex items-center gap-2 text-[13.5px] font-medium text-[#171d1b]">
                  <Icon className="h-4 w-4 shrink-0 text-[#5c6662]" strokeWidth={1.6} />
                  <span>{row.label}</span>
                </dt>
                <dd className="pl-6 text-[13.5px] leading-relaxed text-[#4b5552] sm:pl-0">
                  {row.key === "phone" ? (
                    <a
                      href={`tel:${row.value.replace(/\s+/g, "")}`}
                      className="font-medium text-[#163a31] tabular-nums hover:underline"
                    >
                      {row.value}
                    </a>
                  ) : row.key === "email" ? (
                    <a
                      href={`mailto:${row.value}`}
                      className="font-medium text-[#163a31] hover:underline"
                    >
                      {row.value}
                    </a>
                  ) : (
                    row.value
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      )}

      {notes.length > 0 && (
        <div className="mt-4 rounded-xl border border-[#e4e2da] bg-[#f6f5f0] p-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#171d1b]">
            <Info className="h-4 w-4 shrink-0 text-[#5c6662]" strokeWidth={1.6} />
            <span>Important property information</span>
          </div>
          <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-[#4b5552]">
            {notes.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
