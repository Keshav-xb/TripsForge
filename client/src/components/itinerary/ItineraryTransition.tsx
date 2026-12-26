import { useEffect, useState } from "react";
import { Check } from "lucide-react";

const TRANSITION_STEPS = [
  "Locating your destination",
  "Estimating travel budget",
  "Curating local collections",
  "Opening your itinerary studio",
];

type ItineraryTransitionProps = {
  destination: string;
  region?: string;
  dateRange: string;
  travellers: number;
  nights: number;
  photoUrl?: string;
  stage: number;
  progress: number;
};

/**
 * Full-screen editorial atelier transition shown when continuing from Planner to Itinerary.
 * Keeps the user engaged with smooth progress and soft destination photography while data warms up.
 */
export function ItineraryTransition({
  destination,
  region,
  dateRange,
  travellers,
  nights,
  photoUrl,
  stage,
  progress,
}: ItineraryTransitionProps) {
  const [photoLoaded, setPhotoLoaded] = useState(false);

  useEffect(() => {
    setPhotoLoaded(false);
  }, [photoUrl]);

  return (
    <main
      className="fixed inset-0 z-[1600] flex min-h-[100dvh] flex-col overflow-hidden bg-[#0c211d] text-[#faf9f6]"
      aria-live="polite"
      aria-busy="true"
    >
      {/* Subtle atmospheric destination photo */}
      {photoUrl && (
        <img
          src={photoUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onLoad={() => setPhotoLoaded(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
            photoLoaded ? "opacity-35" : "opacity-0"
          }`}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0b1f1b]/80 via-[#0c211d]/86 to-[#081714]/96" />

      {/* Top brand mark */}
      <div className="relative flex items-center justify-between px-6 py-6 sm:px-10">
        <div className="flex items-center gap-2.5">
          <img
            src="/assets/tripsforge-logo-192.png"
            alt=""
            className="h-7 w-7 rounded-full object-contain"
          />
          <span className="font-display text-lg tracking-[-.02em] text-[#faf9f6]">
            TripsForge
          </span>
        </div>
        <span className="text-[11px] font-medium uppercase tracking-[.16em] text-white/55">
          Preparing folio
        </span>
      </div>

      {/* Center editorial stage */}
      <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 pb-10 sm:px-10">
        {region && (
          <p className="text-xs font-medium tracking-[.12em] text-white/65 uppercase">
            {region}
          </p>
        )}
        <h1 className="mt-2 font-display text-5xl leading-[0.98] tracking-[-.045em] text-white sm:text-7xl">
          {destination}
        </h1>
        <p className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-white/75">
          <span>{dateRange}</span>
          <span aria-hidden="true" className="text-white/35">·</span>
          <span>
            {travellers} traveller{travellers === 1 ? "" : "s"}
          </span>
          <span aria-hidden="true" className="text-white/35">·</span>
          <span>{nights > 0 ? `${nights} night${nights === 1 ? "" : "s"}` : "Day trip"}</span>
        </p>

        {/* Smooth hairline progress bar */}
        <div className="mt-10 h-[2px] w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-[#e6d5b8] transition-[width] duration-500 ease-out"
            style={{ width: `${Math.min(100, Math.max(8, progress))}%` }}
          />
        </div>

        {/* Minimalist checklist steps */}
        <ol className="mt-7 space-y-3.5">
          {TRANSITION_STEPS.map((label, index) => {
            const done = index < stage;
            const active = index === stage;
            return (
              <li
                key={label}
                className={`flex items-center gap-3.5 transition-opacity duration-300 ${
                  index <= stage ? "opacity-100" : "opacity-35"
                }`}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold transition-colors duration-300 ${
                    done
                      ? "bg-[#e6d5b8] text-[#0c211d]"
                      : active
                        ? "border border-[#e6d5b8] bg-[#e6d5b8]/15 text-[#e6d5b8]"
                        : "border border-white/25 text-white/55"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span
                  className={`text-sm sm:text-[15px] ${
                    active ? "font-semibold text-white" : done ? "text-white/80" : "text-white/50"
                  }`}
                >
                  {label}
                </span>
                {active && (
                  <span className="ml-auto h-1.5 w-1.5 animate-ping rounded-full bg-[#e6d5b8]" />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Subtle footer note */}
      <div className="relative px-6 py-5 text-center text-xs text-white/45 sm:px-10">
        Your days stay flexible — build routes on demand or hand-pick every stop once it opens.
      </div>
    </main>
  );
}
