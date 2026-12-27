import { useEffect } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Phone, TrainFront, Utensils, Wallet } from "lucide-react";
import { Link, useRoute } from "wouter";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { setPageSEO } from "@/lib/seo";

type Handbook = {
  slug: string;
  city: string;
  country: string;
  region: string;
  image: string;
  summary: string;
  bestTime: string;
  idealStay: string;
  currency: string;
  dailyBudget: string;
  arrival: string;
  gettingAround: string;
  emergency: string;
  lat: number;
  lng: number;
  neighborhoods: Array<{ name: string; bestFor: string }>;
  highlights: Array<{ title: string; detail: string }>;
  foods: string[];
  etiquette: string[];
  route?: string;
  routeLabel?: string;
};

const handbooks: Record<string, Handbook> = {
  "udaipur-india": {
    slug: "udaipur-india",
    city: "Udaipur",
    country: "India",
    region: "Rajasthan",
    image: "/assets/dest-udaipur.jpg",
    summary: "Lakeside palaces, quiet sandstone havelis, rooftop dinners, and unhurried old-city lanes around Lake Pichola.",
    bestTime: "October to March brings mild afternoons (20–27°C) ideal for palace courtyards and sunset boat rides.",
    idealStay: "3–4 days",
    currency: "INR (₹)",
    dailyBudget: "₹4,000–₹9,500 / day (stay + food)",
    arrival: "Maharana Pratap Airport (UDR) sits 22 km east (~45 min by prepaid cab). Udaipur City railway station is 3 km from Lake Pichola.",
    gettingAround: "Walk inside the old city lanes; use auto-rickshaws or app cabs for hilltop viewpoints and Fateh Sagar Lake.",
    emergency: "112 (all emergencies) · 100 (police) · 108 (ambulance)",
    lat: 24.5854,
    lng: 73.7125,
    neighborhoods: [
      { name: "Lal Ghat & Old City", bestFor: "First-time stays, heritage havelis, walking distance to Lake Pichola" },
      { name: "Hanuman Ghat", bestFor: "Quieter lakeside mornings and boutique rooftop guesthouses" },
      { name: "Fateh Sagar", bestFor: "Modern hotels, wider roads, and peaceful evening lake promenades" },
    ],
    highlights: [
      { title: "City Palace complex", detail: "Arrive at opening (9:30 AM) for cooler courtyards and soft light across the lake." },
      { title: "Lake Pichola at sunset", detail: "Evening boat rides depart from Rameshwar Ghat and circle Jag Mandir." },
      { title: "Monsoon Palace ridge", detail: "Book a return cab for golden hour views across the Aravalli hills." },
      { title: "Hathi Pol & Bada Bazaar", detail: "Miniature paintings, hand-block textiles, and leather notebooks." },
    ],
    foods: ["Dal Baati Churma", "Gatte ki Sabzi", "Kachori at morning stalls", "Mewari thali at rooftop diners"],
    etiquette: [
      "Dress modestly when visiting Jagdish Temple and active shrines; remove footwear outside.",
      "Carry small ₹100–₹200 notes for autos, boat tickets, and smaller market stalls.",
      "Agree on auto-rickshaw fares before boarding if unmetered.",
    ],
  },
  "rishikesh-india": {
    slug: "rishikesh-india",
    city: "Rishikesh",
    country: "India",
    region: "Uttarakhand",
    image: "/assets/dest-rishikesh.jpg",
    summary: "Turquoise Ganges riverbanks beneath forested Himalayan foothills — calm mornings, bridge walks, and outdoor trails.",
    bestTime: "September to November and February to April offer clear mountain air and comfortable river temperatures.",
    idealStay: "3–4 days",
    currency: "INR (₹)",
    dailyBudget: "₹2,800–₹7,500 / day (stay + food)",
    arrival: "Dehradun Jolly Grant Airport (DED) is 21 km away (~40 min by taxi). Yog Nagari Rishikesh rail station connects directly to Delhi.",
    gettingAround: "Footbridges cross the river cleanly; shared Vikram autos and rented scooters cover Tapovan and Shivpuri.",
    emergency: "112 (all emergencies) · 100 (police) · 108 (ambulance)",
    lat: 30.0869,
    lng: 78.2676,
    neighborhoods: [
      { name: "Tapovan", bestFor: "Hillside cafés, boutique hotels, and yoga studios" },
      { name: "Swarg Ashram", bestFor: "Car-free riverfront lanes, peaceful evening walks, and ghats" },
      { name: "Shivpuri", bestFor: "Riverside retreats and starting points for rafting trips" },
    ],
    highlights: [
      { title: "Triveni Ghat evening aarti", detail: "Arrive 30 minutes before dusk to sit along the stone riverfront steps." },
      { title: "Ram Jhula & Janaki Setu", detail: "Pedestrian river crossings linking cafés, temples, and bakeries." },
      { title: "Neer Garh waterfall walk", detail: "A short forested hike north of Tapovan with cool swimming pools." },
      { title: "Beatles Ashram (Chaurasi Kutia)", detail: "Quiet wooded grounds with meditation domes and painted murals." },
    ],
    foods: ["Aloo Puri breakfast", "Wood-fired café plates in Tapovan", "Herbal ginger-honey tea", "Fresh fruit smoothie bowls"],
    etiquette: [
      "Rishikesh is a vegetarian, alcohol-free town around the riverfront zones.",
      "Do not feed monkeys along the suspension bridges; keep loose sunglasses tucked away.",
      "Check river flow advisories before booking seasonal rafting.",
    ],
  },
  "tokyo-japan": {
    slug: "tokyo-japan",
    city: "Tokyo",
    country: "Japan",
    region: "Kanto",
    image: "/assets/dest-tokyo.jpg",
    summary: "Neighborhoods connected by clockwork rail, serene cedar shrines, precision dining, and calm boutique hotels.",
    bestTime: "March–May (spring blossoms) and October–November (crisp autumn foliage) offer the most comfortable walking weather.",
    idealStay: "5–7 days",
    currency: "JPY (¥)",
    dailyBudget: "₹12,000–₹24,000 / day (stay + food)",
    arrival: "Haneda (HND) is 30 min from central Tokyo by Monorail/Keikyu line. Narita (NRT) is ~60 min via Narita Express or Skyliner.",
    gettingAround: "Load a Suica or Pasmo IC card into your phone wallet — it covers metro, JR trains, buses, and convenience stores seamlessly.",
    emergency: "110 (police) · 119 (ambulance & fire)",
    lat: 35.6762,
    lng: 139.6503,
    neighborhoods: [
      { name: "Shinjuku", bestFor: "Unbeatable train hub, lively evenings, and fast airport access" },
      { name: "Asakusa & Ueno", bestFor: "Old-town streets, quieter boutique hotels, and better nightly value" },
      { name: "Shibuya & Ebisu", bestFor: "Specialty coffee, design shopping, and great dinner neighborhoods" },
    ],
    highlights: [
      { title: "Senso-ji & Asakusa early morning", detail: "Visit before 8:00 AM for empty temple approaches and quiet laneways." },
      { title: "Meiji Jingu forest walk", detail: "A towering cedar grove steps away from Harajuku and Shibuya." },
      { title: "Yanaka old district", detail: "Surviving wooden storefronts, neighborhood bakeries, and calm alleys." },
      { title: "Tsukiji Outer Market", detail: "Morning sushi counters, grilled skewers, and matcha stalls." },
    ],
    foods: ["Tonkotsu or shoyu ramen", "Counter-seat sushi", "Fresh yakitori skewers", "Conbini egg sandos & morning onigiri"],
    etiquette: [
      "Keep voice volume low on trains and set phones to silent mode.",
      "Do not walk and eat in narrow streets; pause beside the stall or designated bin area.",
      "No tipping is expected anywhere in Japan — exceptional service is standard.",
    ],
    route: "japan-city-and-temple-loop",
    routeLabel: "Japan city and temple loop",
  },
  "paris-france": {
    slug: "paris-france",
    city: "Paris",
    country: "France",
    region: "Île-de-France",
    image: "/assets/dest-paris.jpg",
    summary: "Walkable limestone boulevards, river quays along the Seine, morning boulangeries, and timeless museums.",
    bestTime: "April to June and September to October offer warm strolling days and shorter museum lines than peak summer.",
    idealStay: "4–5 days",
    currency: "EUR (€)",
    dailyBudget: "₹14,000–₹28,000 / day (stay + food)",
    arrival: "CDG connects via RER B train (~35 min to central Paris) or fixed-rate official taxi. Orly connects directly via Metro Line 14.",
    gettingAround: "Central Paris is compact and best explored on foot; Metro handles longer hops across arrondissements.",
    emergency: "112 (EU emergency) · 17 (police) · 15 (medical)",
    lat: 48.8566,
    lng: 2.3522,
    neighborhoods: [
      { name: "Le Marais (3e/4e)", bestFor: "Walkable streets, galleries, cafés, and central access" },
      { name: "Saint-Germain-des-Prés (6e)", bestFor: "Classic Left Bank charm, bookstores, and quiet squares" },
      { name: "Canal Saint-Martin (10e)", bestFor: "Independent bakeries, younger energy, and fair hotel rates" },
    ],
    highlights: [
      { title: "Seine river walk at dusk", detail: "Start near Pont Neuf and stroll past Île de la Cité as streetlamps turn on." },
      { title: "Louvre & Musée d'Orsay", detail: "Book timed-entry tickets weeks ahead; note Tuesday (Louvre) and Monday (Orsay) closures." },
      { title: "Montmartre side streets", detail: "Step one block behind Sacré-Cœur for quiet staircases and morning bakeries." },
      { title: "Jardin du Luxembourg", detail: "Grab a warm pastry nearby and rest in the classic green garden chairs." },
    ],
    foods: ["Flaky butter croissants", "Steak frites or bistro plat du jour", "Buckwheat galettes", "Warm baguette & regional cheese"],
    etiquette: [
      "Always greet shopkeepers and servers with 'Bonjour' before asking a question.",
      "Tap water ('une carafe d'eau') is safe, free, and standard at every sit-down restaurant.",
      "Keep zipped bags close in crowded Metro hubs and major museum plazas.",
    ],
  },
};

export default function CityHandbook() {
  const [, params] = useRoute("/guides/:citySlug");
  const guide = params?.citySlug ? handbooks[params.citySlug] : undefined;

  useEffect(() => {
    if (!guide) return;
    const title = `${guide.city} Travel Guide | TripsForge`;
    const description = `${guide.summary} Practical travel planning notes for ${guide.city}, ${guide.country}.`;
    setPageSEO({ title, description, path: `/guides/${guide.slug}` });
    const id = "tripsforge-tourist-destination";
    let script = document.getElementById(id) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = id;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "TouristDestination",
      name: guide.city,
      description,
      url: `https://www.tripsforge.com/guides/${guide.slug}`,
      geo: { "@type": "GeoCoordinates", latitude: guide.lat, longitude: guide.lng },
      containedInPlace: { "@type": "AdministrativeArea", name: `${guide.region}, ${guide.country}` },
    }).replace(/</g, "\\u003c");
    return () => {
      document.getElementById(id)?.remove();
    };
  }, [guide]);

  if (!guide) {
    return (
      <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-5 py-24">
          <h1 className="font-display text-4xl">Guide not found</h1>
          <p className="mt-4 text-[#52645b]">This city guide is not in the featured collection yet.</p>
          <Link href="/guides" className="mt-6 inline-flex text-sm font-semibold text-[#17312b] underline underline-offset-4">
            Browse all travel guides
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17312b]">
      <SiteHeader />

      {/* Full-bleed destination hero */}
      <section className="relative isolate min-h-[360px] overflow-hidden sm:min-h-[460px]">
        <img
          src={guide.image}
          alt={`${guide.city}, ${guide.country}`}
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111917]/86 via-[#111917]/38 to-[#111917]/18"
        />
        <div className="mx-auto flex min-h-[360px] max-w-6xl flex-col justify-between px-5 pb-12 pt-8 text-white sm:min-h-[460px] sm:px-8 sm:pb-14 lg:px-10">
          <Link
            href="/guides"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-white/85 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> All guides
          </Link>

          <div className="max-w-3xl">
            <p className="text-sm font-medium text-white/80">
              {guide.region} · {guide.country}
            </p>
            <h1 className="mt-1 font-display text-5xl leading-[.98] tracking-[-.045em] sm:text-7xl">
              {guide.city}
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-7 text-white/88 sm:text-lg">
              {guide.summary}
            </p>
          </div>
        </div>
      </section>

      {/* At-a-glance strip */}
      <section className="border-b border-[#17312b]/14 bg-[#fffdf8]">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-7 sm:px-8 lg:grid-cols-4 lg:px-10">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#52645b]">
              <Clock3 className="h-3.5 w-3.5" /> Ideal stay
            </p>
            <p className="mt-1 text-base font-semibold text-[#17312b]">{guide.idealStay}</p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#52645b]">
              <Wallet className="h-3.5 w-3.5" /> Daily estimate
            </p>
            <p className="mt-1 text-base font-semibold text-[#17312b]">{guide.dailyBudget}</p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#52645b]">
              <CalendarDays className="h-3.5 w-3.5" /> Currency
            </p>
            <p className="mt-1 text-base font-semibold text-[#17312b]">{guide.currency}</p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#52645b]">
              <Phone className="h-3.5 w-3.5" /> Emergency
            </p>
            <p className="mt-1 text-sm font-semibold text-[#17312b]">{guide.emergency}</p>
          </div>
        </div>
      </section>

      <main className="mx-auto grid max-w-6xl gap-14 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:px-10">
        <div className="divide-y divide-[#17312b]/14">
          <section className="pb-10">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">Best time to visit</h2>
            <p className="mt-3 max-w-2xl text-[15px] leading-7 text-[#314a44]">{guide.bestTime}</p>
          </section>

          <section className="py-10">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">Where to stay</h2>
            <div className="mt-5 divide-y divide-[#17312b]/10 border-y border-[#17312b]/10">
              {guide.neighborhoods.map(area => (
                <div key={area.name} className="py-4">
                  <h3 className="text-base font-semibold text-[#17312b]">{area.name}</h3>
                  <p className="mt-1 text-sm text-[#52645b]">{area.bestFor}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="py-10">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">Arrival &amp; getting around</h2>
            <div className="mt-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-[#17312b]">From the airport</h3>
                <p className="mt-1 text-sm leading-7 text-[#40534b]">{guide.arrival}</p>
              </div>
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#17312b]">
                  <TrainFront className="h-4 w-4 text-[#52645b]" /> Local transit
                </h3>
                <p className="mt-1 text-sm leading-7 text-[#40534b]">{guide.gettingAround}</p>
              </div>
            </div>
          </section>

          <section className="py-10">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">Worth making time for</h2>
            <div className="mt-5 divide-y divide-[#17312b]/10 border-y border-[#17312b]/10">
              {guide.highlights.map(item => (
                <div key={item.title} className="py-4">
                  <h3 className="text-base font-semibold text-[#17312b]">{item.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[#52645b]">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="py-10">
            <h2 className="flex items-center gap-2 font-display text-3xl tracking-[-.03em] text-[#17312b]">
              <Utensils className="h-6 w-6 text-[#52645b]" /> Local food to try
            </h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {guide.foods.map(food => (
                <li key={food} className="border-b border-[#17312b]/10 pb-3 text-sm font-medium text-[#314a44]">
                  {food}
                </li>
              ))}
            </ul>
          </section>

          <section className="pt-10">
            <h2 className="font-display text-3xl tracking-[-.03em] text-[#17312b]">Etiquette &amp; practical tips</h2>
            <ul className="mt-5 space-y-3">
              {guide.etiquette.map(tip => (
                <li key={tip} className="border-l-2 border-[#17312b]/25 pl-4 text-sm leading-7 text-[#40534b]">
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Sticky action rail */}
        <aside className="h-fit border-t border-[#17312b]/14 pt-6 lg:sticky lg:top-24 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <h3 className="font-display text-2xl text-[#17312b]">Plan {guide.city}</h3>
          <p className="mt-2 text-sm leading-6 text-[#52645b]">
            Compare stays, check flights, or turn this guide into a day-by-day itinerary.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link
              href={`/journey?destination=${encodeURIComponent(`${guide.city}, ${guide.country}`)}&destinationLat=${guide.lat}&destinationLng=${guide.lng}`}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#17312b] px-5 text-sm font-semibold text-[#faf9f6] transition hover:bg-[#23483f]"
            >
              Build itinerary <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={`/hotels?destination=${encodeURIComponent(`${guide.city}, ${guide.country}`)}`}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#17312b]/22 px-5 text-sm font-semibold text-[#17312b] hover:border-[#17312b]"
            >
              Explore {guide.city} hotels
            </Link>
            <Link
              href={`/flights?destination=${encodeURIComponent(`${guide.city}, ${guide.country}`)}`}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#17312b]/22 px-5 text-sm font-semibold text-[#17312b] hover:border-[#17312b]"
            >
              Compare flights
            </Link>
            {guide.route && (
              <Link
                href={`/routes/${guide.route}`}
                className="mt-2 text-center text-xs font-semibold text-[#52645b] underline underline-offset-4 hover:text-[#17312b]"
              >
                {guide.routeLabel}
              </Link>
            )}
          </div>
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}