import { useState, type FormEvent } from "react";
import { ArrowUpRight, CheckCircle2, X } from "lucide-react";
import type { PartnerLink } from "./types";

type DirectCheckoutModalProps = {
  open: boolean;
  onClose: () => void;
  hotelId: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  guests: number;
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
  partnerLinks,
}: DirectCheckoutModalProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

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

  const primaryPartners = partnerLinks.filter((p) =>
    ["agoda", "booking", "expedia"].includes(p.provider)
  );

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
        className="relative w-full max-w-md rounded-2xl border p-6 shadow-xl sm:p-7"
        style={{
          backgroundColor: "var(--tf-surface)",
          borderColor: "var(--tf-border)",
          color: "var(--tf-hotel-ink)",
          fontFamily: "var(--font-inter)",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full p-2 text-[#5c6662] transition-colors hover:bg-[#f6f5f0] hover:text-[#171d1b]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>

        <div className="flex items-center gap-3">
          <img
            src="/assets/tripsforge-logo-192.png"
            alt="TripsForge"
            className="h-9 w-9 rounded-lg object-contain"
          />
          <div>
            <p className="text-xs font-medium tracking-wide text-[#5c6662]">TripsForge Direct</p>
            <h2 id="direct-checkout-title" className="text-lg font-semibold leading-snug text-[#171d1b]">
              Direct checkout isn&apos;t open yet
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#5c6662]">
          We&apos;re still rolling out direct bookings for <strong className="font-medium text-[#171d1b]">{hotelName}</strong>.
          Your dates and guests are kept below so you can finish booking with a partner right away.
        </p>

        <div
          className="mt-4 grid grid-cols-3 gap-2 rounded-xl border px-3.5 py-3 text-xs tabular-nums"
          style={{ backgroundColor: "var(--tf-bg)", borderColor: "var(--tf-border)" }}
        >
          <div>
            <span className="block text-[#5c6662]">Check-in</span>
            <span className="mt-0.5 block font-semibold text-[#171d1b]">{checkIn}</span>
          </div>
          <div>
            <span className="block text-[#5c6662]">Check-out</span>
            <span className="mt-0.5 block font-semibold text-[#171d1b]">{checkOut}</span>
          </div>
          <div>
            <span className="block text-[#5c6662]">Guests</span>
            <span className="mt-0.5 block font-semibold text-[#171d1b]">
              {guests} {guests === 1 ? "guest" : "guests"}
            </span>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <p className="text-xs font-medium text-[#5c6662]">Book now with a partner</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {primaryPartners.map((partner) => (
              <a
                key={partner.provider}
                href={partner.redirectUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-2.5 text-sm font-medium text-[#171d1b] transition-colors hover:bg-[#ebf1ee] hover:text-[#1d4d40]"
                style={{ borderColor: "var(--tf-border)" }}
              >
                {partner.label}
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </a>
            ))}
          </div>
        </div>

        <div className="mt-6 border-t pt-5" style={{ borderColor: "var(--tf-border)" }}>
          {submitted ? (
            <div className="flex items-start gap-2.5 rounded-xl bg-[#ebf1ee] p-3.5 text-sm text-[#1d4d40]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>You&apos;re on the list. We&apos;ll email you when direct booking opens for this stay.</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <label htmlFor="waitlist-email" className="block text-xs font-medium text-[#5c6662]">
                Notify me when direct booking launches
              </label>
              <div className="flex gap-2">
                <input
                  id="waitlist-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-w-0 flex-1 rounded-xl border bg-white px-3 py-2 text-sm text-[#171d1b] placeholder:text-[#5c6662]/70 focus:outline-none focus:ring-2 focus:ring-[#163a31]/25"
                  style={{ borderColor: "var(--tf-border)" }}
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="shrink-0 rounded-xl px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60"
                  style={{ backgroundColor: "var(--tf-hotel-forest)" }}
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
