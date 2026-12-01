import { useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, ClipboardList } from "lucide-react";
import { useTrip } from "@/contexts/TripContext";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";

const params = new URLSearchParams(window.location.search);
const origin = params.get("origin") ?? "";
const destination = params.get("destination") ?? "";
const travelDate = params.get("travelDate") ?? "";
const dateLabel = travelDate
  ? new Date(travelDate + "T12:00:00").toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  : "Date not selected";

const routeQuery = (extra: Record<string, string> = {}) => {
  const query = new URLSearchParams(params);
  for (const [key, value] of Object.entries(extra)) query.set(key, value);
  return query.toString();
};

const transportOptions = [
  {
    id: "flights",
    title: "Flights",
    subtitle: "Air travel",
    image:
      "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1200&q=85",
    alt: "Airplane wing above the clouds",
    href: () => `/flights?${routeQuery({ departureDate: travelDate })}`,
  },
  {
    id: "trains",
    title: "Trains",
    subtitle: "Rail journeys",
    image:
      "https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=1200&q=85",
    alt: "Passenger train moving through the countryside",
    href: () => `/transport/train?${routeQuery()}`,
  },
  {
    id: "taxis",
    title: "Taxis & cars",
    subtitle: "Road travel",
    image:
      "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1200&q=85",
    alt: "Modern car on the road",
    href: () => `/transport/car?${routeQuery()}`,
  },
  {
    id: "buses",
    title: "Buses",
    subtitle: "Bus journeys",
    image:
      "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1200&q=85",
    alt: "Coach bus travelling on a highway",
    href: () => `/transport/bus?${routeQuery()}`,
  },
];

export default function TransportOptions() {
  const [, navigate] = useLocation();
  const { trip } = useTrip();
  const selectedCount = trip.transportLegs?.length ?? 0;

  useEffect(
    () =>
      setPageSEO({
        title: "Choose Transport | TripsForge",
        description: "Choose flights, trains, taxis or buses for your TripsForge journey.",
        path: "/transport",
        indexable: false,
      }),
    [],
  );

  return (
    <div className="min-h-screen bg-[#f7f2e7] text-[#123a35]">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/planner")}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#637e76] transition hover:text-[#123a35]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Journey Studio
          </button>
          <button type="button" onClick={() => navigate("/transportation")} className="inline-flex items-center gap-2 rounded-full border border-[#123a35]/15 bg-white px-4 py-2.5 text-sm font-bold text-[#123a35] transition hover:border-[#e6651b]/50">
            <ClipboardList className="h-4 w-4" /> My Journey <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#e9eee7] px-1 text-[10px]">{selectedCount}</span>
          </button>
        </div>

        <header className="max-w-2xl">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-[#637e76]">
            <MapPin className="h-3.5 w-3.5" />
            Transportation
          </p>
          <h1 className="mt-3 font-display text-4xl tracking-tight sm:text-5xl">
            Choose how you travel
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#637e76] sm:text-base">
            Pick a way to get there. We’ll carry your journey details into the search.
          </p>
        </header>

        <section
          aria-label="Selected journey"
          className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-[#123a35]/10 bg-white px-4 py-4 shadow-sm sm:px-5"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#87958f]">
              Your route
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-extrabold text-[#123a35]">
              <span>{origin || "Origin not set"}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#e6651b]" />
              <span>{destination || "Destination not set"}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#f3f5ef] px-3 py-2 text-xs font-semibold text-[#45645b]">
            <CalendarDays className="h-4 w-4" />
            {dateLabel}
          </div>
        </section>

        <section aria-label="Transport types" className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-x-6 sm:gap-y-8">
          {transportOptions.map((option, index) => (
            <button
              key={option.id}
              type="button"
              onClick={() => navigate(option.href())}
              className="group min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6651b] focus-visible:ring-offset-4 focus-visible:ring-offset-[#f7f2e7]"
              aria-label={`Search ${option.title}`}
            >
              <div className="relative aspect-[1.55/1] overflow-hidden rounded-[20px] bg-[#dce2d8] shadow-[0_8px_24px_rgba(18,58,53,.08)] sm:rounded-[24px]">
                <img
                  src={option.image}
                  alt={option.alt}
                  loading={index > 1 ? "lazy" : "eager"}
                  className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />
                <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-[#123a35] shadow-sm transition group-hover:bg-[#e6651b] group-hover:text-white sm:right-4 sm:top-4 sm:h-10 sm:w-10">
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:-rotate-45" />
                </span>
                <span className="absolute bottom-3 left-3 text-[10px] font-bold uppercase tracking-[.14em] text-white/90 sm:bottom-4 sm:left-4">
                  0{index + 1}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2 px-0.5 pt-3 sm:pt-4">
                <div className="min-w-0">
                  <h2 className="font-display text-xl leading-tight tracking-tight sm:text-2xl">
                    {option.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-[#71857e] sm:text-sm">{option.subtitle}</p>
                </div>
              </div>
            </button>
          ))}
        </section>

        <p className="mt-7 text-xs leading-5 text-[#87958f]">
          Search availability and fares depend on the data source for each transport type.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
