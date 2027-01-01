import { useEffect, useState } from "react";
import { ArrowRight, BedDouble, MapPin, Star } from "lucide-react";
import { Link } from "wouter";

type VerifiedHotelListItem = {
  id: string;
  slug: string;
  name: string;
  city: string;
  country: string;
  address: string | null;
  ratingValue: number | null;
  ratingCount: number | null;
  photoUrl: string | null;
  amenities: string[];
};

type VerifiedStaysSectionProps = {
  checkIn: string;
  checkOut: string;
  guests: number;
  currency: string;
};

export function VerifiedStaysSection({
  checkIn,
  checkOut,
  guests,
  currency,
}: VerifiedStaysSectionProps) {
  const [hotels, setHotels] = useState<VerifiedHotelListItem[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    fetch("/api/hotels")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; hotels?: VerifiedHotelListItem[] } | null) => {
        if (active && json?.ok && Array.isArray(json.hotels)) {
          setHotels(json.hotels);
        }
      })
      .catch(() => {
        // Keep section hidden if catalog cannot be reached
      });
    return () => {
      active = false;
    };
  }, []);

  if (hotels.length === 0) return null;

  const qs = new URLSearchParams({
    checkIn,
    checkOut,
    guests: String(guests),
    currency,
  }).toString();

  return (
    <section
      aria-labelledby="verified-stays-heading"
      className="mt-14"
      style={{ fontFamily: "var(--font-inter)" }}
    >
      <div
        className="mb-7 flex flex-wrap items-end justify-between gap-3 border-b pb-4"
        style={{ borderColor: "var(--tf-border)" }}
      >
        <div className="flex items-center gap-3">
          <img
            src="/assets/tripsforge-logo-192.png"
            alt="TripsForge"
            className="h-7 w-7 rounded-md object-contain"
          />
          <div>
            <h2
              id="verified-stays-heading"
              className="text-2xl font-semibold tracking-tight text-[#171d1b] sm:text-3xl"
              style={{ fontFamily: "var(--font-playfair)" }}
            >
              Verified stays
            </h2>
            <p className="mt-0.5 text-sm text-[#5c6662]">
              Live rate comparison across direct and booking partners.
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-[#5c6662] tabular-nums">
          {hotels.length} {hotels.length === 1 ? "property" : "properties"}
        </span>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {hotels.map((hotel) => {
          const showPhoto = Boolean(hotel.photoUrl && !failedImages[hotel.id]);
          return (
            <Link
              key={hotel.id}
              href={`/hotels/${encodeURIComponent(hotel.slug)}?${qs}`}
              className="group flex flex-col overflow-hidden rounded-2xl border transition-shadow hover:shadow-md"
              style={{
                backgroundColor: "var(--tf-surface)",
                borderColor: "var(--tf-border)",
              }}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#ebe9e1]">
                {showPhoto ? (
                  <img
                    src={hotel.photoUrl!}
                    alt={hotel.name}
                    loading="lazy"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [hotel.id]: true }))
                    }
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="grid h-full place-items-center text-[#5c6662]/60">
                    <BedDouble className="h-8 w-8" strokeWidth={1.5} />
                  </div>
                )}
                {hotel.ratingValue !== null ? (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#171d1b]/85 px-2.5 py-1 text-xs font-semibold text-white tabular-nums">
                    <Star className="h-3 w-3 fill-[#c46f2d] text-[#c46f2d]" strokeWidth={1.5} />
                    {hotel.ratingValue.toFixed(1)}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-1 flex-col p-4">
                <p className="text-xs font-medium text-[#5c6662]">
                  {hotel.city}, {hotel.country}
                </p>
                <h3
                  className="mt-1 text-xl font-semibold leading-snug text-[#171d1b] group-hover:underline group-hover:underline-offset-4"
                  style={{ fontFamily: "var(--font-playfair)" }}
                >
                  {hotel.name}
                </h3>

                {hotel.address ? (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-[#5c6662]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    <span className="line-clamp-1">{hotel.address}</span>
                  </p>
                ) : null}

                {hotel.amenities.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {hotel.amenities.slice(0, 3).map((item) => (
                      <span
                        key={item}
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: "var(--tf-bg)",
                          color: "var(--tf-hotel-ink)",
                          border: "1px solid var(--tf-border)",
                        }}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div
                  className="mt-auto flex items-center justify-between border-t pt-3.5 text-xs font-semibold"
                  style={{
                    marginTop: "1rem",
                    borderColor: "var(--tf-border)",
                    color: "var(--tf-hotel-forest)",
                  }}
                >
                  <span>Compare live rates</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                    strokeWidth={1.75}
                  />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
