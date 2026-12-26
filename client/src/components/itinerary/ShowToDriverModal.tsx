import { useEffect, useState } from "react";
import { Check, Copy, MapPin, X } from "lucide-react";
import {
  detectTravelRegion,
  getDriverPhrase,
  type GeoCoords,
} from "@/lib/transportHandoff";

export type DriverCardTarget = {
  title: string;
  localName?: string;
  address?: string;
  localAddress?: string;
  location?: GeoCoords;
};

/**
 * High-contrast, taxi-ready pocket card showing the destination in the local
 * script (when tagged) plus a polite local phrase and copyable address.
 */
export function ShowToDriverModal({
  target,
  cityName,
  onClose,
}: {
  target: DriverCardTarget;
  cityName: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const region = detectTravelRegion(cityName, target.location);
  const phrase = getDriverPhrase(region, cityName);

  const primaryTitle = target.localName?.trim() || target.title;
  const secondaryTitle = target.localName?.trim() ? target.title : "";
  const primaryAddress = target.localAddress?.trim() || target.address?.trim() || cityName;
  const secondaryAddress =
    target.localAddress?.trim() && target.address?.trim() ? target.address.trim() : "";

  const copyPayload = [
    primaryTitle,
    secondaryTitle,
    primaryAddress,
    secondaryAddress,
    target.location && (target.location.lat !== 0 || target.location.lng !== 0)
      ? `${target.location.lat.toFixed(5)}, ${target.location.lng.toFixed(5)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyPayload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in some sandboxed contexts.
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1650] flex items-center justify-center bg-[#081714]/88 p-4 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Driver card for ${target.title}`}
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-[#faf9f6] text-[#17312b] shadow-2xl"
        onClick={event => event.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between bg-[#17312b] px-5 py-4 text-[#faf9f6] sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[.12em] text-[#e6d5b8]">
              Show to driver · {phrase.language}
            </p>
            <p className="mt-0.5 text-sm font-medium text-white/85">{phrase.english}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close driver card"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/12 text-white hover:bg-white/22"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* High-contrast readable body */}
        <div className="space-y-6 px-6 py-8 sm:px-8 sm:py-10">
          <div className="rounded-2xl bg-[#efeee8] px-4 py-3 text-center">
            <p className="text-xl font-semibold leading-snug text-[#17312b] sm:text-2xl">
              {phrase.nativeText}
            </p>
            {phrase.romanized && (
              <p className="mt-1 text-xs font-medium text-[#52645b]">{phrase.romanized}</p>
            )}
          </div>

          <div className="text-center">
            <h2 className="break-words font-display text-4xl font-semibold leading-[1.12] tracking-[-.03em] text-[#10201c] sm:text-5xl">
              {primaryTitle}
            </h2>
            {secondaryTitle && (
              <p className="mt-2.5 text-base font-medium text-[#52645b]">{secondaryTitle}</p>
            )}
          </div>

          <div className="space-y-1.5 border-t border-[#202b28]/12 pt-5 text-center">
            <p className="inline-flex items-center justify-center gap-1.5 text-base font-semibold leading-snug text-[#202b28] sm:text-lg">
              <MapPin className="h-4 w-4 shrink-0 text-[#17312b]" />
              <span>{primaryAddress}</span>
            </p>
            {secondaryAddress && (
              <p className="text-sm text-[#52645b]">{secondaryAddress}</p>
            )}
            {target.location && (target.location.lat !== 0 || target.location.lng !== 0) && (
              <p className="pt-1 font-mono text-xs tabular-nums text-[#66766e]">
                {target.location.lat.toFixed(5)}, {target.location.lng.toFixed(5)}
              </p>
            )}
          </div>
        </div>

        {/* Bottom actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#202b28]/10 bg-[#f3f1ea] px-6 py-4">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition-colors hover:bg-[#24483f]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Address copied" : "Copy address"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-full border border-[#202b28]/18 bg-[#fdfcf9] px-5 text-sm font-semibold text-[#202b28] hover:border-[#17312b]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
