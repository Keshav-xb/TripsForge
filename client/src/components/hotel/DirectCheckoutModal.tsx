import { useState, type FormEvent } from "react";
import { ArrowUpRight, CheckCircle2, X } from "lucide-react";
import { diffNights, formatStayDate, type PartnerLink } from "./types";

type DirectCheckoutModalProps = {
  open: boolean;
  onClose: () => void;
  hotelId: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  selectedRoomName?: string | null;
  partnerLinks: PartnerLink[];
};

export function DirectCheckoutModal({
  open,
  onClose,
  hotelId,
  hotelName,
  checkIn,
  checkOut,
  guests,
  selectedRoomName,
  partnerLinks,
}: DirectCheckoutModalProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const nights = diffNights(checkIn, checkOut);
  const primaryPartners = partnerLinks.filter((p) =>
    ["agoda", "booking", "expedia"].includes(p.provider)
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotelId,
          email: email.trim(),
          checkIn,
          checkOut,
          guests,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Could not save your email right now.");
      } else {
        setSubmitted(true);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171d1b]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="direct-checkout-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-md rounded-xl border border-[#e4e2da] bg-white p-6 shadow-2xl sm:p-7"
        style={{ fontFamily: "var(--font-inter)", color: "#171d1b" }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full p-2 text-[#5c6662] transition hover:bg-[#f6f5f0] hover:text-[#171d1b]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <img
            src="/assets/tripsforge-logo-192.png"
            alt="TripsForge"
            className="h-9 w-9 shrink-0 rounded-lg object-contain"
          />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c6662]">
              TripsForge Direct
            </p>
            <h2
              id="direct-checkout-title"
              className="text-lg font-semibold leading-snug text-[#171d1b]"
            >
              Direct checkout isn&apos;t open yet
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#5c6662]">
          We&apos;re still rolling out direct bookings for{" "}
          <span className="font-medium text-[#171d1b]">{hotelName}</span>. Your stay details are
          saved below so you can complete your reservation with a partner immediately.
        </p>

        {/* Flat hairline summary strip — no nested rounded box */}
        <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-[#e4e2da] py-3.5 text-xs tabular-nums">
          <div>
            <dt className="text-[#5c6662]">Dates</dt>
            <dd className="mt-0.5 font-semibold text-[#171d1b]">
              {formatStayDate(checkIn)} – {formatStayDate(checkOut)}
            </dd>
          </div>
          <div>
            <dt className="text-[#5c6662]">Duration</dt>
            <dd className="mt-0.5 font-semibold text-[#171d1b]">
              {nights} {nights === 1 ? "night" : "nights"}
            </dd>
          </div>
          <div>
            <dt className="text-[#5c6662]">Guests</dt>
            <dd className="mt-0.5 font-semibold text-[#171d1b]">
              {guests} {guests === 1 ? "guest" : "guests"}
            </dd>
          </div>
        </dl>

        {selectedRoomName ? (
          <p className="mt-3 text-xs text-[#5c6662]">
            Selected room: <span className="font-medium text-[#171d1b]">{selectedRoomName}</span>
          </p>
        ) : null}

        <div className="mt-5">
          <p className="mb-2.5 text-xs font-medium text-[#5c6662]">
            Continue with a booking partner
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {primaryPartners.map((partner) => (
              <a
                key={partner.provider}
                href={partner.redirectUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex h-10 items-center justify-center gap-1 rounded-lg border border-[#e4e2da] bg-white px-3 text-sm font-medium text-[#171d1b] transition hover:border-[#163a31] hover:bg-[#ebf1ee] hover:text-[#1d4d40]"
              >
                {partner.label}
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </a>
            ))}
          </div>
        </div>

        <div className="mt-6 border-t border-[#e4e2da] pt-5">
          {submitted ? (
            <div className="flex items-start gap-2.5 bg-[#ebf1ee] px-3.5 py-3 text-sm text-[#1d4d40]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>
                You&apos;re on the waitlist. We&apos;ll notify you as soon as direct checkout opens
                for this property.
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2">
              <label
                htmlFor="waitlist-email"
                className="block text-xs font-medium text-[#5c6662]"
              >
                Notify me when direct booking opens
              </label>
              <div className="flex gap-2">
                <input
                  id="waitlist-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 min-w-0 flex-1 rounded-lg border border-[#e4e2da] bg-white px-3 text-sm text-[#171d1b] placeholder:text-[#5c6662]/70 focus:border-[#163a31] focus:outline-none focus:ring-2 focus:ring-[#163a31]/15"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 shrink-0 rounded-lg bg-[#163a31] px-4 text-sm font-medium text-white transition hover:bg-[#0f2922] disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Notify me"}
                </button>
              </div>
              {error ? <p className="text-xs text-[#9f3a2b]">{error}</p> : null}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
