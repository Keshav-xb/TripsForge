import { useRef, useState } from "react";
import { BedDouble, ChevronLeft, ChevronRight } from "lucide-react";
import type { HotelImageItem } from "./types";

type HotelGalleryProps = {
  hotelName: string;
  images: HotelImageItem[];
};

/**
 * Full-width swipeable photo carousel with smooth CSS snap scrolling,
 * counter pill (1 / N), and category captions when supplied by the API.
 */
export function HotelGallery({ hotelName, images }: HotelGalleryProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const [activeIndex, setActiveIndex] = useState(0);

  const visibleImages = images.filter((img) => img.url && !failedUrls[img.url]);
  const total = visibleImages.length;

  const scrollToIndex = (index: number) => {
    const el = scrollerRef.current;
    if (!el || total === 0) return;
    const clamped = Math.max(0, Math.min(total - 1, index));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
    setActiveIndex(clamped);
  };

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth === 0) return;
    const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < total) {
      setActiveIndex(nextIdx);
    }
  };

  if (total === 0) {
    return (
      <div className="mx-4 mt-4 flex h-48 items-center justify-center rounded-xl border border-[#e4e2da] bg-[#f6f5f0] text-[#5c6662] sm:mx-6 sm:h-64">
        <div className="flex flex-col items-center gap-2 text-xs">
          <BedDouble className="h-8 w-8 opacity-50" strokeWidth={1.5} />
          <span>No property photos available</span>
        </div>
      </div>
    );
  }

  const activeCaption = visibleImages[activeIndex]?.caption;

  return (
    <div className="px-4 pt-4 sm:px-6">
      <div className="relative overflow-hidden rounded-xl border border-[#e4e2da] bg-[#f6f5f0]">
        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {visibleImages.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className="relative h-60 w-full shrink-0 snap-center sm:h-80"
            >
              <img
                src={img.url}
                alt={img.caption || `${hotelName} photo ${idx + 1}`}
                loading={idx === 0 ? "eager" : "lazy"}
                onError={() =>
                  setFailedUrls((prev) => ({ ...prev, [img.url]: true }))
                }
                className="h-full w-full object-cover"
              />
            </div>
          ))}
        </div>

        {/* Desktop Prev / Next controls */}
        {total > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              disabled={activeIndex === 0}
              onClick={() => scrollToIndex(activeIndex - 1)}
              className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-[#171d1b]/70 text-white backdrop-blur-sm transition hover:bg-[#171d1b] disabled:opacity-30 sm:grid"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              disabled={activeIndex >= total - 1}
              onClick={() => scrollToIndex(activeIndex + 1)}
              className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-[#171d1b]/70 text-white backdrop-blur-sm transition hover:bg-[#171d1b] disabled:opacity-30 sm:grid"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </>
        ) : null}

        {/* Counter pill + optional API caption */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#171d1b]/65 via-[#171d1b]/20 to-transparent px-3 pb-3 pt-8">
          <span className="truncate text-xs font-medium text-white/95">
            {activeCaption || ""}
          </span>
          <span className="shrink-0 rounded-full bg-[#171d1b]/80 px-2.5 py-1 text-xs font-semibold tabular-nums text-white backdrop-blur-sm">
            {activeIndex + 1} / {total}
          </span>
        </div>
      </div>
    </div>
  );
}
