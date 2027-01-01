import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Loader2, Lock, X } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import { cleanRoomName } from "@/lib/bookingPartners";

export type BookableHotel = {
  hotelId: string;
  name: string;
  address?: string;
  city?: string;
  image?: string;
  price?: number | null;
  currency?: string;
  roomName?: string;
  offerId?: string;
};

type PrebookSession = {
  prebookId: string;
  transactionId?: string;
  secretKey?: string;
  price: number | null;
  currency: string;
  checkin: string;
  checkout: string;
  priceDifferencePercent?: number;
  cancellationChanged?: boolean;
  boardChanged?: boolean;
  environment: "sandbox" | "live";
};

type BookingConfirmation = {
  bookingId: string;
  hotelConfirmationCode?: string;
  status: string;
  checkin: string;
  checkout: string;
  hotelName?: string;
  price: number | null;
  currency: string;
  environment: "sandbox" | "live";
};

const STORAGE_KEY = "tripsforge:pending-hotel-booking";

export function HotelBookModal({
  hotel,
  startDate,
  endDate,
  nights,
  adults,
  onClose,
}: {
  hotel: BookableHotel;
  startDate: string;
  endDate: string;
  nights: number;
  adults: number;
  onClose: () => void;
}) {
  const [step, setStep] = useState<"prebooking" | "details" | "confirming" | "confirmed" | "error">("prebooking");
  const [session, setSession] = useState<PrebookSession | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    if (!hotel.offerId) {
      setErrorMessage("This room rate expired or is unavailable for instant checkout. Please choose a partner link instead.");
      setStep("error");
      return;
    }
    const controller = new AbortController();
    const input = JSON.stringify({ json: { offerId: hotel.offerId } });
    fetch(`/api/trpc/hotels.prebook?input=${encodeURIComponent(input)}`, { signal: controller.signal })
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body?.error?.json?.message || "Could not lock this room rate right now.");
        }
        return body?.result?.data?.json as PrebookSession;
      })
      .then(data => {
        if (controller.signal.aborted) return;
        if (!data?.prebookId) throw new Error("Prebook session could not be created.");
        setSession(data);
        try {
          sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              prebookId: data.prebookId,
              transactionId: data.transactionId,
              hotelName: hotel.name,
              checkin: data.checkin || startDate,
              checkout: data.checkout || endDate,
              price: data.price,
              currency: data.currency,
            }),
          );
        } catch { /* ignore storage quota errors */ }
        setStep("details");
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : "Could not lock this room rate right now.";
        setErrorMessage(msg.replace(/^HOTEL_PREBOOK_FAILED:/, "").trim() || "Could not lock this room rate right now.");
        setStep("error");
      });
    return () => controller.abort();
  }, [endDate, hotel.name, hotel.offerId, startDate]);

  const handleConfirmBooking = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!session?.prebookId || !session?.transactionId) {
      setErrorMessage("Booking session is missing payment transaction details.");
      setStep("error");
      return;
    }
    setStep("confirming");
    setErrorMessage("");
    try {
      const input = JSON.stringify({
        json: {
          prebookId: session.prebookId,
          transactionId: session.transactionId,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          remarks: remarks.trim() || undefined,
        },
      });
      const res = await fetch(`/api/trpc/hotels.book?input=${encodeURIComponent(input)}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const raw = body?.error?.json?.message || "Booking could not be completed.";
        throw new Error(raw.replace(/^HOTEL_BOOK_FAILED:/, "").trim());
      }
      const data = body?.result?.data?.json as BookingConfirmation;
      setConfirmation(data);
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch { /* ignore */ }
      setStep("confirmed");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Booking could not be completed.");
      setStep("error");
    }
  };

  const room = cleanRoomName(hotel.roomName);
  const displayPrice = session?.price ?? hotel.price;
  const displayCurrency = session?.currency || hotel.currency || "USD";

  const modal = (
    <div
      className="fixed inset-0 z-[1580] flex items-end justify-center bg-[#0c211d]/65 backdrop-blur-[2px] sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hotel-book-title"
        onClick={event => event.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-[#faf9f6] shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#202b28]/10 px-6 pb-4 pt-5">
          <div>
            <h3 id="hotel-book-title" className="font-display text-2xl leading-tight text-[#17312b]">
              {step === "confirmed" ? "Booking confirmed" : "Reserve your stay"}
            </h3>
            <p className="mt-0.5 text-sm text-[#52645b]">{hotel.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#202b28]/14 bg-[#fdfcf9] text-[#17312b] hover:border-[#17312b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === "prebooking" && (
            <div className="flex flex-col items-center py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#17312b]" />
              <p className="mt-3 font-medium text-[#17312b]">Confirming live room availability…</p>
              <p className="mt-1 text-sm text-[#52645b]">Locking your rate before you enter guest details.</p>
            </div>
          )}

          {step === "confirming" && (
            <div className="flex flex-col items-center py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#17312b]" />
              <p className="mt-3 font-medium text-[#17312b]">Completing your reservation…</p>
              <p className="mt-1 text-sm text-[#52645b]">Please keep this window open.</p>
            </div>
          )}

          {step === "error" && (
            <div className="space-y-4 py-4">
              <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
                <div>
                  <p className="font-semibold">Unable to complete booking</p>
                  <p className="mt-1 text-red-800">{errorMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-11 w-full rounded-full bg-[#17312b] text-sm font-semibold text-[#faf9f6] hover:bg-[#24483f]"
              >
                Back to hotel options
              </button>
            </div>
          )}

          {step === "confirmed" && confirmation && (
            <div className="space-y-5 py-2">
              <div className="flex items-start gap-3 rounded-2xl border border-[#245940]/20 bg-[#e6f0e8] p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#245940]" />
                <div>
                  <p className="font-semibold text-[#17312b]">
                    {confirmation.environment === "sandbox"
                      ? "Test reservation confirmed (no real charge)"
                      : "Your reservation is confirmed"}
                  </p>
                  <p className="mt-0.5 text-sm text-[#34463f]">
                    {confirmation.hotelName || hotel.name} · {confirmation.checkin || startDate} to {confirmation.checkout || endDate}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-[#202b28]/10 rounded-2xl border border-[#202b28]/10 bg-[#fdfcf9] px-4 text-sm">
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#52645b]">Booking ID</dt>
                  <dd className="font-mono font-semibold text-[#17312b]">{confirmation.bookingId}</dd>
                </div>
                {confirmation.hotelConfirmationCode && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#52645b]">Hotel confirmation</dt>
                    <dd className="font-mono font-semibold text-[#17312b]">{confirmation.hotelConfirmationCode}</dd>
                  </div>
                )}
                {confirmation.price && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#52645b]">Total</dt>
                    <dd className="font-semibold tabular-nums text-[#17312b]">
                      {formatCurrency(confirmation.price, confirmation.currency || displayCurrency)}
                    </dd>
                  </div>
                )}
              </dl>

              <button
                type="button"
                onClick={onClose}
                className="h-11 w-full rounded-full bg-[#17312b] text-sm font-semibold text-[#faf9f6] hover:bg-[#24483f]"
              >
                Done
              </button>
            </div>
          )}

          {step === "details" && session && (
            <form onSubmit={handleConfirmBooking} className="space-y-4">
              {session.environment === "sandbox" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                  Test mode active — bookings run in preview mode and do not charge real cards.
                </div>
              )}

              <div className="rounded-2xl border border-[#202b28]/10 bg-[#f4f2ec] p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#17312b]">{room.title || "Selected room"}</p>
                    <p className="mt-0.5 text-xs text-[#52645b]">
                      {session.checkin || startDate} to {session.checkout || endDate} · {nights} {nights === 1 ? "night" : "nights"} · {Math.max(1, adults)} guest{adults === 1 ? "" : "s"}
                    </p>
                  </div>
                  {displayPrice && (
                    <p className="shrink-0 font-display text-2xl tabular-nums text-[#17312b]">
                      {formatCurrency(displayPrice, displayCurrency)}
                    </p>
                  )}
                </div>
                {(session.cancellationChanged || session.boardChanged || (session.priceDifferencePercent ?? 0) !== 0) && (
                  <p className="mt-2 text-xs font-medium text-amber-900">
                    The hotel updated this rate&apos;s terms or price slightly during verification. Review before confirming.
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[#40534b]">First name</span>
                  <input
                    required
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    placeholder="Alex"
                    className="h-11 w-full rounded-xl border border-[#202b28]/16 bg-white px-3.5 text-sm text-[#17312b] outline-none focus:border-[#17312b]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[#40534b]">Last name</span>
                  <input
                    required
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    placeholder="Sharma"
                    className="h-11 w-full rounded-xl border border-[#202b28]/16 bg-white px-3.5 text-sm text-[#17312b] outline-none focus:border-[#17312b]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#40534b]">Email for confirmation</span>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-xl border border-[#202b28]/16 bg-white px-3.5 text-sm text-[#17312b] outline-none focus:border-[#17312b]"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[#40534b]">Special request (optional)</span>
                <input
                  value={remarks}
                  onChange={e => setRemarks(e.target.value)}
                  placeholder="Early check-in, quiet floor…"
                  className="h-11 w-full rounded-xl border border-[#202b28]/16 bg-white px-3.5 text-sm text-[#17312b] outline-none focus:border-[#17312b]"
                />
              </label>

              <button
                type="submit"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#17312b] text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#24483f]"
              >
                <Lock className="h-4 w-4" />
                {session.environment === "sandbox" ? "Confirm test booking" : "Confirm booking"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
