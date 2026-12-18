/** Monsoon Atlas data layer: route-first Indian travel demo records with deterministic itinerary construction. */
export type Interest =
  | "Nature"
  | "Food"
  | "History"
  | "Adventure"
  | "Shopping"
  | "Nightlife"
  | "Photography"
  | "Culture"
  | "Beaches"
  | "Architecture"
  | "Family";

export type Activity = {
  id: string;
  time: string;
  title: string;
  description: string;
  category: Interest | "Local pick";
  cost: number;
  duration: string;
  distance: string;
  marker: number;
  location?: { lat: number; lng: number };
  sourceUrl?: string;
  image?: string;
  address?: string;
  kind?: string;
  openingHours?: string;
  website?: string;
  source?: string;
  wikipediaUrl?: string;
  directionsUrl?: string;
};

export type PlanInputs = {
  destination: string;
  startLocation: string;
  destinationLocation?: { lat: number; lng: number };
  startLocationPoint?: { lat: number; lng: number };
  startDate: string;
  endDate: string;
  adults: number;
  children: number;
  budget: number;
  currency: string;
  budgetLevel: "Budget" | "Balanced" | "Premium";
  interests: Interest[];
  travelStyle: "Relaxed" | "Balanced" | "Packed";
};

export type DayPlan = {
  day: number;
  title: string;
  subtitle: string;
  activities: Activity[];
};

export type ForgedTrip = {
  transportLegs?: import("./transportLegs").TransportLeg[];
  destination: Destination;
  plan: PlanInputs;
  days: DayPlan[];
  budget: {
    transportation: number;
    hotels: number;
    food: number;
    activities: number;
    miscellaneous: number;
    total: number;
  };
  totalDistance: number;
  travelTime: string;
  score: number;
};

export type DiscoveredPlace = {
  id: string;
  name: string;
  address?: string;
  rating?: number;
  priceLevel?: number;
  category: Interest | "Local pick";
  location: { lat: number; lng: number };
  sourceUrl?: string;
};

export type Destination = {
  name: string;
  region: string;
  image: string;
  price: number;
  bestTime: string;
  description: string;
  category: string;
  mapLabel: string;
  themes: string[];
  location: { lat: number; lng: number };
  activities: Omit<Activity, "id" | "marker">[];
};

export const INDIAN_DESTINATIONS: Destination[] = [
  {
    name: "Jaipur",
    region: "Rajasthan",
    location: { lat: 26.9124, lng: 75.7873 },
    image:
      "https://raw.githubusercontent.com/Keshav-xb/TripsForge/3307af91cdc5a51ff45fabc25f69aaf07b6e3942/destination-assets/jaipur.jpg",
    price: 11900,
    bestTime: "Oct — Mar",
    category: "Culture & food",
    mapLabel: "Pink City circuit",
    themes: [
      "History",
      "Food",
      "Architecture",
      "Shopping",
      "Photography",
      "Culture",
    ],
    description:
      "Courtyards, craft studios and desert light woven into one deliberate route.",
    activities: [
      {
        time: "08:30",
        title: "Masala chai at Sahu",
        description: "A spice-laced local start near the old city lanes.",
        category: "Food",
        cost: 120,
        duration: "35 min",
        distance: "0 km",
        location: { lat: 26.9209, lng: 75.8232 },
      },
      {
        time: "09:30",
        title: "Amber Fort ramparts",
        description:
          "Climb through mirrored halls and sunlit courtyards before the crowds.",
        category: "History",
        cost: 200,
        duration: "2 hr",
        distance: "11.4 km",
        location: { lat: 26.9855, lng: 75.8513 },
      },
      {
        time: "12:30",
        title: "Panna Meena ka Kund",
        description:
          "A geometric stepwell made for slow photographs and cool shade.",
        category: "Architecture",
        cost: 0,
        duration: "35 min",
        distance: "1.8 km",
        location: { lat: 26.9877, lng: 75.8541 },
      },
      {
        time: "14:00",
        title: "Rajasthani thali lunch",
        description: "A relaxed thali with gatte, ker and freshly made rotis.",
        category: "Food",
        cost: 520,
        duration: "1 hr",
        distance: "8.2 km",
        location: { lat: 26.9271, lng: 75.8244 },
      },
      {
        time: "16:00",
        title: "City Palace galleries",
        description:
          "Royal textiles, ceremonial courtyards and blue-painted doorways.",
        category: "Culture",
        cost: 700,
        duration: "1.5 hr",
        distance: "2.1 km",
        location: { lat: 26.9258, lng: 75.8237 },
      },
      {
        time: "18:30",
        title: "Hawa Mahal blue hour",
        description:
          "See the honeycomb façade take on its softest evening colour.",
        category: "Photography",
        cost: 0,
        duration: "45 min",
        distance: "0.6 km",
        location: { lat: 26.9239, lng: 75.8267 },
      },
      {
        time: "20:00",
        title: "Johari Bazaar browse",
        description:
          "A focused hour for block prints, silver and hand-made keepsakes.",
        category: "Shopping",
        cost: 0,
        duration: "1 hr",
        distance: "0.4 km",
        location: { lat: 26.9219, lng: 75.8285 },
      },
      {
        time: "21:15",
        title: "Courtyard dinner",
        description: "Regional small plates in a softly lit heritage haveli.",
        category: "Food",
        cost: 900,
        duration: "1.5 hr",
        distance: "1.2 km",
        location: { lat: 26.9209, lng: 75.8232 },
      },
    ],
  },
  {
    name: "Goa",
    region: "Goa",
    location: { lat: 15.4909, lng: 73.8278 },
    image:
      "https://raw.githubusercontent.com/Keshav-xb/TripsForge/3307af91cdc5a51ff45fabc25f69aaf07b6e3942/destination-assets/goa.jpg",
    price: 14800,
    bestTime: "Nov — Feb",
    category: "Beaches & slow days",
    mapLabel: "Coastal loop",
    themes: ["Beaches", "Food", "Nature", "Nightlife", "Photography"],
    description:
      "Salt air, quiet coves and a generous pace from one shoreline to the next.",
    activities: [
      {
        time: "08:00",
        title: "Beachside breakfast",
        description:
          "Poee, fruit and strong coffee where the palms meet the sand.",
        category: "Food",
        cost: 320,
        duration: "50 min",
        distance: "0 km",
      },
      {
        time: "09:30",
        title: "Kayak the Nerul backwaters",
        description:
          "Paddle quietly beneath mangroves with a local naturalist.",
        category: "Nature",
        cost: 950,
        duration: "1.5 hr",
        distance: "4.4 km",
      },
      {
        time: "12:00",
        title: "Fontainhas colour walk",
        description:
          "A pastel-lined pocket of old Panjim with photogenic doors.",
        category: "Photography",
        cost: 0,
        duration: "1.5 hr",
        distance: "8.8 km",
      },
      {
        time: "14:00",
        title: "Konkan seafood lunch",
        description:
          "Fresh catch, sol kadhi and a quiet view over the estuary.",
        category: "Food",
        cost: 780,
        duration: "1 hr",
        distance: "1.2 km",
      },
      {
        time: "16:30",
        title: "Hidden cove swim",
        description:
          "A low-key beach stretch selected for your afternoon tide.",
        category: "Beaches",
        cost: 0,
        duration: "1.5 hr",
        distance: "12.6 km",
      },
      {
        time: "19:00",
        title: "Sunset at Chapora",
        description: "Watch the coast turn copper from the old fort’s edge.",
        category: "Photography",
        cost: 50,
        duration: "1 hr",
        distance: "6.3 km",
      },
      {
        time: "21:00",
        title: "Vinyl bar session",
        description:
          "A small, warm evening stop with coastal cocktails and records.",
        category: "Nightlife",
        cost: 900,
        duration: "2 hr",
        distance: "3.5 km",
      },
    ],
  },
  {
    name: "Manali",
    region: "Himachal Pradesh",
    location: { lat: 32.2396, lng: 77.1887 },
    image:
      "https://raw.githubusercontent.com/Keshav-xb/TripsForge/3307af91cdc5a51ff45fabc25f69aaf07b6e3942/destination-assets/manali.jpg",
    price: 13600,
    bestTime: "Mar — Jun",
    category: "Mountain adventure",
    mapLabel: "Kullu valley traverse",
    themes: ["Nature", "Adventure", "Photography", "Family", "Food"],
    description:
      "Cedar trails, glacial rivers and a mountain-day rhythm with room to breathe.",
    activities: [
      {
        time: "07:30",
        title: "Mountain breakfast",
        description: "Warm siddu and tea before the valley wakes fully.",
        category: "Food",
        cost: 250,
        duration: "40 min",
        distance: "0 km",
      },
      {
        time: "09:00",
        title: "Jogini Falls trail",
        description:
          "A steady forest climb with mountain views opening in stages.",
        category: "Nature",
        cost: 0,
        duration: "2.5 hr",
        distance: "5.1 km",
      },
      {
        time: "12:30",
        title: "River-view lunch",
        description: "Simple Himachali comfort food beside the Beas.",
        category: "Food",
        cost: 480,
        duration: "1 hr",
        distance: "3.2 km",
      },
      {
        time: "14:30",
        title: "Solang Valley ropeway",
        description: "A high, scenic ascent built for a wide horizon view.",
        category: "Adventure",
        cost: 750,
        duration: "2 hr",
        distance: "13.4 km",
      },
      {
        time: "17:30",
        title: "Cedar forest portrait walk",
        description: "A brief golden-hour loop on quiet forest paths.",
        category: "Photography",
        cost: 0,
        duration: "50 min",
        distance: "9.8 km",
      },
      {
        time: "19:30",
        title: "Old Manali dinner",
        description: "A relaxed meal in the village’s lantern-lit lanes.",
        category: "Food",
        cost: 650,
        duration: "1.5 hr",
        distance: "4.3 km",
      },
      {
        time: "21:30",
        title: "Stories by the fire",
        description: "A low-key mountain evening at your stay.",
        category: "Family",
        cost: 0,
        duration: "1 hr",
        distance: "0.2 km",
      },
    ],
  },
  {
    name: "Kerala",
    region: "Kerala",
    location: { lat: 9.4981, lng: 76.3388 },
    image:
      "https://raw.githubusercontent.com/Keshav-xb/TripsForge/3307af91cdc5a51ff45fabc25f69aaf07b6e3942/destination-assets/kerala.jpg",
    price: 15400,
    bestTime: "Sep — Mar",
    category: "Nature & wellness",
    mapLabel: "Backwater passage",
    themes: ["Nature", "Food", "Culture", "Family", "Photography"],
    description:
      "Backwater mornings, spice-rich kitchens and unhurried village channels.",
    activities: [
      {
        time: "07:30",
        title: "Filter coffee & appam",
        description: "A gentle breakfast with local fruit and coconut stew.",
        category: "Food",
        cost: 240,
        duration: "45 min",
        distance: "0 km",
      },
      {
        time: "09:00",
        title: "Backwater canoe ride",
        description:
          "Glide through palm-fringed channels with a local boatman.",
        category: "Nature",
        cost: 1100,
        duration: "2 hr",
        distance: "1.1 km",
      },
      {
        time: "12:00",
        title: "Village kitchen lunch",
        description: "Home-style sadya served on a banana leaf.",
        category: "Food",
        cost: 450,
        duration: "1 hr",
        distance: "3.5 km",
      },
      {
        time: "14:00",
        title: "Coir workshop visit",
        description:
          "Meet the makers behind Kerala’s traditional coconut fibre craft.",
        category: "Culture",
        cost: 250,
        duration: "1 hr",
        distance: "2.2 km",
      },
      {
        time: "16:30",
        title: "Sunset lagoon photographs",
        description:
          "A still-water interlude as the birds return to the palms.",
        category: "Photography",
        cost: 0,
        duration: "1 hr",
        distance: "4.6 km",
      },
      {
        time: "19:00",
        title: "Ayurvedic wind-down",
        description: "A short restorative treatment arranged near your stay.",
        category: "Family",
        cost: 1200,
        duration: "1.5 hr",
        distance: "0.5 km",
      },
      {
        time: "21:00",
        title: "Coconut curry dinner",
        description: "Fresh regional plates in a garden-facing dining room.",
        category: "Food",
        cost: 650,
        duration: "1.5 hr",
        distance: "0.4 km",
      },
    ],
  },
  {
    name: "Udaipur",
    region: "Rajasthan",
    location: { lat: 24.5854, lng: 73.7125 },
    image:
      "https://images.unsplash.com/photo-1589901164570-f9de6556e1c1?auto=format&fit=crop&w=1000&q=85",
    price: 12700,
    bestTime: "Oct — Mar",
    category: "Romantic lakes",
    mapLabel: "Lake city loop",
    themes: ["Architecture", "Culture", "Food", "Photography"],
    description:
      "Lakeside palaces and whitewashed alleys for a romantic, unhurried circuit.",
    activities: [],
  },
  {
    name: "Rishikesh",
    region: "Uttarakhand",
    location: { lat: 30.0869, lng: 78.2676 },
    image:
      "https://images.unsplash.com/photo-1581793745862-99ರ್ಮ?auto=format&fit=crop&w=1000&q=85",
    price: 9800,
    bestTime: "Sep — Nov",
    category: "Adventure & nature",
    mapLabel: "Ganga river line",
    themes: ["Adventure", "Nature", "Food", "Culture"],
    description:
      "River mornings, forest air and a pulse of adventure in every bend.",
    activities: [],
  },
  {
    name: "Srinagar",
    region: "Kashmir",
    location: { lat: 34.0837, lng: 74.7973 },
    image:
      "https://raw.githubusercontent.com/Keshav-xb/TripsForge/3307af91cdc5a51ff45fabc25f69aaf07b6e3942/destination-assets/srinagar.jpg",
    price: 17600,
    bestTime: "Apr — Oct",
    category: "Lakes & mountains",
    mapLabel: "Dal Lake circuit",
    themes: ["Nature", "Photography", "Food", "Family"],
    description:
      "A gentle lakeside route through gardens, mountain views and old-city flavour.",
    activities: [],
  },
];

const INTERNATIONAL_DESTINATIONS: Destination[] = [
  {
    name: "Tokyo",
    region: "Japan",
    location: { lat: 35.6762, lng: 139.6503 },
    image: "https://images.unsplash.com/photo-1540959733332-eab4de009ab2?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Mar — May · Oct — Nov",
    category: "Culture & city life",
    mapLabel: "Tokyo neighbourhood circuit",
    themes: ["Culture", "History", "Food", "Architecture", "Shopping", "Photography", "Family"],
    description: "A city of historic temple grounds, neighbourhood streets, gardens and contemporary design.",
    activities: [
      { time: "09:00", title: "Senso-ji and Nakamise Street", description: "Explore Asakusa’s historic temple precinct and its traditional shopping approach. Check local visitor guidance before arrival.", category: "History", cost: 0, duration: "1.5 hr", distance: "0 km", location: { lat: 35.7148, lng: 139.7967 } },
      { time: "11:00", title: "Ueno Park and museum quarter", description: "Walk the broad park paths and choose a museum or gallery that matches your interests. Museum admission and opening days vary.", category: "Culture", cost: 0, duration: "1.5 hr", distance: "3.2 km", location: { lat: 35.7146, lng: 139.7732 } },
      { time: "13:00", title: "Ameyoko market streets", description: "Browse the lively market lanes between Ueno and Okachimachi and stop for lunch from the local food stalls.", category: "Food", cost: 0, duration: "1 hr", distance: "1.2 km", location: { lat: 35.7098, lng: 139.7745 } },
      { time: "15:00", title: "Meiji Jingu forest approach", description: "Follow the wooded approach to this major Shinto shrine near Harajuku. Keep to marked paths and respect shrine etiquette.", category: "Culture", cost: 0, duration: "1.5 hr", distance: "7.0 km", location: { lat: 35.6764, lng: 139.6993 } },
      { time: "17:00", title: "Shibuya crossing and Hachiko", description: "See one of Tokyo’s best-known city intersections and explore the surrounding streets on foot.", category: "Photography", cost: 0, duration: "1 hr", distance: "2.4 km", location: { lat: 35.6595, lng: 139.7005 } },
      { time: "19:00", title: "Shinjuku evening streets", description: "Explore the illuminated streets around Shinjuku. Choose dining venues based on current opening hours and your preferences.", category: "Food", cost: 0, duration: "2 hr", distance: "4.5 km", location: { lat: 35.6938, lng: 139.7034 } },
    ],
  },

  {
    name: "Kyoto",
    region: "Japan",
    location: { lat: 35.0116, lng: 135.7681 },
    image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Mar — May · Oct — Nov",
    category: "Culture & heritage",
    mapLabel: "Eastern Kyoto temple walk",
    themes: ["Culture", "History", "Architecture", "Food", "Photography"],
    description: "Temple paths, traditional lanes, gardens and intimate neighbourhood food culture.",
    activities: [],
  },
  {
    name: "Bali",
    region: "Indonesia",
    location: { lat: -8.4095, lng: 115.1889 },
    image: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Apr — Oct",
    category: "Island & wellness",
    mapLabel: "Ubud to southern coast",
    themes: ["Nature", "Beaches", "Culture", "Food", "Adventure"],
    description: "Rice terraces, temple landscapes, volcanic scenery and a varied island coastline.",
    activities: [],
  },
  {
    name: "Singapore",
    region: "Singapore",
    location: { lat: 1.3521, lng: 103.8198 },
    image: "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Feb — Apr",
    category: "City & food",
    mapLabel: "Marina Bay city circuit",
    themes: ["Architecture", "Food", "Shopping", "Family", "Nature"],
    description: "A compact city of hawker centres, waterfront architecture, gardens and distinct cultural quarters.",
    activities: [],
  },
  {
    name: "Paris",
    region: "France",
    location: { lat: 48.8566, lng: 2.3522 },
    image: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Apr — Jun · Sep — Oct",
    category: "Art & city life",
    mapLabel: "Seine and historic quarters",
    themes: ["Culture", "History", "Architecture", "Food", "Shopping"],
    description: "Museum days, riverside walks, neighbourhood markets and grand city landmarks.",
    activities: [],
  },
  {
    name: "Rome",
    region: "Italy",
    location: { lat: 41.9028, lng: 12.4964 },
    image: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Apr — Jun · Sep — Oct",
    category: "Ancient history",
    mapLabel: "Historic centre walk",
    themes: ["History", "Architecture", "Culture", "Food", "Photography"],
    description: "Ancient streets, layered history, piazzas and a food culture best explored on foot.",
    activities: [],
  },
  {
    name: "Swiss Alps",
    region: "Switzerland",
    location: { lat: 46.8182, lng: 8.2275 },
    image: "https://images.unsplash.com/photo-1617395547071-98efcee72011?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Jun — Sep · Dec — Mar",
    category: "Mountain adventure",
    mapLabel: "Jungfrau region",
    themes: ["Nature", "Adventure", "Photography", "Family"],
    description: "Mountain railways, alpine villages, glacier viewpoints and marked hiking routes.",
    activities: [],
  },
  {
    name: "Istanbul",
    region: "Türkiye",
    location: { lat: 41.0082, lng: 28.9784 },
    image: "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Apr — May · Sep — Nov",
    category: "Culture & crossroads",
    mapLabel: "Historic peninsula and Bosphorus",
    themes: ["Culture", "History", "Architecture", "Food", "Shopping"],
    description: "A city between continents, with imperial landmarks, ferries, bazaars and layered neighbourhoods.",
    activities: [],
  },
  {
    name: "Cape Town",
    region: "South Africa",
    location: { lat: -33.9249, lng: 18.4241 },
    image: "https://images.unsplash.com/photo-1580060839134-75a5edca2e99?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Nov — Mar",
    category: "Coast & outdoors",
    mapLabel: "Peninsula coastal drive",
    themes: ["Nature", "Adventure", "Beaches", "Food", "Photography"],
    description: "Ocean-facing neighbourhoods, mountain trails, vineyards and dramatic coastal scenery.",
    activities: [],
  },
  {
    name: "New York City",
    region: "United States",
    location: { lat: 40.7128, lng: -74.0060 },
    image: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Apr — Jun · Sep — Nov",
    category: "Global city",
    mapLabel: "Manhattan neighbourhood route",
    themes: ["Architecture", "Culture", "Food", "Shopping", "Photography"],
    description: "A neighbourhood-led city break across museums, skyline views, parks and independent food spots.",
    activities: [],
  },
  {
    name: "Machu Picchu",
    region: "Peru",
    location: { lat: -13.1631, lng: -72.5450 },
    image: "https://images.unsplash.com/photo-1526392060635-9d6019884377?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "May — Sep",
    category: "Archaeology & adventure",
    mapLabel: "Sacred Valley and Machu Picchu",
    themes: ["History", "Adventure", "Nature", "Culture", "Photography"],
    description: "Andean landscapes, Inca heritage and a high-altitude journey that rewards careful planning.",
    activities: [],
  },
  {
    name: "Dubai",
    region: "United Arab Emirates",
    location: { lat: 25.2048, lng: 55.2708 },
    image: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "Nov — Mar",
    category: "Modern city & desert",
    mapLabel: "Downtown to desert",
    themes: ["Architecture", "Shopping", "Adventure", "Food", "Family"],
    description: "Modern skyline experiences, traditional creek districts, desert landscapes and global dining.",
    activities: [],
  },
  {
    name: "Barcelona",
    region: "Spain",
    location: { lat: 41.3874, lng: 2.1686 },
    image: "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=1200&q=85",
    price: 0,
    bestTime: "May — Jun · Sep — Oct",
    category: "Architecture & coast",
    mapLabel: "Modernisme and waterfront",
    themes: ["Architecture", "Beaches", "Culture", "Food", "Shopping"],
    description: "Gaudí landmarks, lively markets, Mediterranean waterfront and walkable historic quarters.",
    activities: [],
  },
];

// Lead with international destinations so the homepage presents TripsForge as a global product.
export const EXPLORE_DESTINATIONS: Destination[] = [
  ...INTERNATIONAL_DESTINATIONS,
  ...INDIAN_DESTINATIONS,
];



const defaultStartDate = (() => { const date = new Date(); date.setDate(date.getDate() + 30); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; })();
const defaultEndDate = (() => { const date = new Date(); date.setDate(date.getDate() + 33); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; })();

export const defaultPlan: PlanInputs = {
  destination: "",
  startLocation: "",
  startDate: defaultStartDate,
  endDate: defaultEndDate,
  adults: 1,
  children: 0,
  budget: 20000,
  currency: "INR",
  budgetLevel: "Balanced",
  interests: [],
  travelStyle: "Balanced",
};

export const blankPlan: PlanInputs = {
  ...defaultPlan,
  destination: "",
  startLocation: "",
  startDate: (() => { const date = new Date(); date.setDate(date.getDate() + 30); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; })(),
  endDate: (() => { const date = new Date(); date.setDate(date.getDate() + 33); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; })(),
  adults: 1,
  children: 0,
  interests: [],
};

export function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  })
    .format(value)
    .replace("₹", "₹");
}

export function formatDateRange(startDate: string, endDate: string) {
  const format = (date: string) =>
    new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  return `${format(startDate)} — ${format(endDate)}`;
}

export function getDestination(name: string) {
  const known = EXPLORE_DESTINATIONS.find(destination => destination.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase());
  if (known) return known;
  return {
    name: name.trim(),
    region: "",
    image: "",
    price: 0,
    bestTime: "",
    description: "",
    category: "",
    mapLabel: "",
    themes: [],
    location: { lat: 0, lng: 0 },
    activities: [],
  } satisfies Destination;
}

export function getTripDays(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T12:00:00`).getTime();
  const end = new Date(`${endDate}T12:00:00`).getTime();
  const distance = Math.round((end - start) / 86400000);
  return Math.min(5, Math.max(1, Number.isFinite(distance) ? distance : 3));
}

export function buildTrip(plan: PlanInputs): ForgedTrip {
  if (!plan.destination.trim()) {
    const destination: Destination = {
      name: "",
      region: "",
      image: "",
      price: 0,
      bestTime: "",
      description: "Choose a destination to begin your itinerary.",
      category: "",
      mapLabel: "",
      themes: [],
      location: plan.destinationLocation ?? { lat: 0, lng: 0 },
      activities: [],
    };
    return {
      destination,
      plan,
      days: [],
      budget: { transportation: 0, hotels: 0, food: 0, activities: 0, miscellaneous: 0, total: 0 },
      totalDistance: 0,
      travelTime: "0h",
      score: 0,
    };
  }
  const normalizeDestinationName = (value: string) =>
    value.split(",")[0].trim().toLocaleLowerCase().replace(/\s+/g, " ");
  const requestedDestination = normalizeDestinationName(plan.destination);
  const knownDestination = EXPLORE_DESTINATIONS.find(destination =>
    normalizeDestinationName(destination.name) === requestedDestination
  );
  // Never borrow another city's landmarks, route title, or coordinates for an
  // unlisted destination. Use neutral draft content until place discovery is
  // connected to itinerary generation.
  const destination: Destination = knownDestination
    ? {
        ...knownDestination,
        name: plan.destination,
        location: plan.destinationLocation ?? knownDestination.location,
      }
    : {
        name: plan.destination,
        region: "Selected destination",
        image: "",
        price: 0,
        bestTime: "Check local seasonal conditions",
        description: "A draft route ready to be personalized with verified local places.",
        category: "Explore",
        mapLabel: "local discovery route",
        themes: plan.interests,
        location: plan.destinationLocation ?? { lat: 0, lng: 0 },
        activities: [],
      };
  const dayCount = getTripDays(plan.startDate, plan.endDate);
  // Only use destination-authored activities. Generic fallback stops made
  // unrelated cities look identical and falsely implied local research.
  const templates = destination.activities;
  const selectedThemes = new Set(plan.interests);
  // Preserve destination-authored visit order. When interests are selected, filter
  // without reordering the day so neighbourhood sequences remain geographically coherent.
  const routePool = selectedThemes.size
    ? templates.filter(activity => activity.category === "Food" || selectedThemes.has(activity.category as Interest))
    : templates;
  const targetActivities = plan.travelStyle === "Relaxed" ? 4 : plan.travelStyle === "Packed" ? 6 : 5;
  const plannedActivityCount = Math.min(routePool.length, dayCount * targetActivities);
  const activitiesPerDay = Math.ceil(plannedActivityCount / dayCount);
  const days: DayPlan[] = Array.from({ length: dayCount }, (_, dayIndex) => {
    const start = dayIndex * activitiesPerDay;
    const activities = routePool.slice(start, Math.min(start + activitiesPerDay, plannedActivityCount))
      .map((source, activityIndex) => ({
        ...source,
        id: `${dayIndex}-${activityIndex}-${source.title.replaceAll(" ", "-")}`,
        marker: activityIndex + 1,
      }));
    return {
      day: dayIndex + 1,
      title: routePool.length
        ? dayIndex === 0 ? `Arrival & ${destination.mapLabel}` : dayIndex === dayCount - 1 ? "A final unhurried chapter" : `Explore ${destination.name}`
        : dayIndex === 0 ? `Start exploring ${destination.name}` : `Discover more of ${destination.name}`,
      subtitle: activities.length
        ? `Curated destination notes · ${activities.length} suggested ${activities.length === 1 ? "stop" : "stops"}. Confirm current venue details before visiting.`
        : "No verified local places are attached to this day. Add places from live discovery to build the route.",
      activities,
    };
  });
  const total = Math.max(0, plan.budget);
  const budget = {
    transportation: Math.round(total * 0.18),
    hotels: Math.round(total * 0.32),
    food: Math.round(total * 0.2),
    activities: Math.round(total * 0.18),
    miscellaneous: Math.round(total * 0.12),
    total,
  };
  return {
    destination,
    plan,
    days,
    budget,
    // These require routed coordinates and verified feasibility data.
    totalDistance: 0,
    travelTime: "Not calculated",
    score: 0,
  };
}

export function diversifyTripWithPlaces(
  trip: ForgedTrip,
  places: DiscoveredPlace[]
): ForgedTrip {
  const usedTitles = new Set<string>();
  const placeActivities = places.map(
    (place, index): Activity => ({
      id: `live-${place.id}`,
      time: "",
      title: place.name,
      description: place.address
        ? `A live place selected near your route: ${place.address}.`
        : "A live place selected near your route.",
      category: place.category,
      cost: place.priceLevel ? place.priceLevel * 350 : 0,
      duration:
        place.category === "Food"
          ? "1 hr"
          : place.category === "Shopping"
            ? "1.5 hr"
            : "2 hr",
      distance: "nearby",
      marker: index + 1,
      location: place.location,
    })
  );
  let nextPlace = 0;

  const days = trip.days.map(day => ({
    ...day,
    activities: day.activities.map(activity => {
      const titleKey = activity.title.trim().toLocaleLowerCase();
      if (!usedTitles.has(titleKey)) {
        usedTitles.add(titleKey);
        return activity;
      }
      while (
        nextPlace < placeActivities.length &&
        usedTitles.has(
          placeActivities[nextPlace].title.trim().toLocaleLowerCase()
        )
      )
        nextPlace += 1;
      const replacement = placeActivities[nextPlace++];
      if (!replacement) return activity;
      usedTitles.add(replacement.title.trim().toLocaleLowerCase());
      return { ...replacement, time: activity.time, marker: activity.marker };
    }),
  }));

  return { ...trip, days };
}
