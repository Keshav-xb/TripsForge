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
  travelTime?: string;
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
  ¶»§q«^u½¸¸(€½¹ÍĞ‘•ÍÑ¥¹…Ñ¥½¸è•ÍÑ¥¹…Ñ¥½¸€ô­¹½İ¹•ÍÑ¥¹…Ñ¥½¸(€€€€üì(€€€€€€€€¸¸¹­¹½İ¹•ÍÑ¥¹…Ñ¥½¸°(€€€€€€€¹…µ”èÁ±…¸¹‘•ÍÑ¥¹…Ñ¥½¸°(€€€€€€€±½…Ñ¥½¸èÁ±…¸¹‘•ÍÑ¥¹…Ñ¥½¹1½…Ñ¥½¸€üü­¹½İ¹•ÍÑ¥¹…Ñ¥½¸¹±½…Ñ¥½¸°(€€€€€ô(€€€€èì(€€€€€€€¹…µ”èÁ±…¸¹‘•ÍÑ¥¹…Ñ¥½¸°(€€€€€€€É•¥½¸è€‰M•±•Ñ•‘•ÍÑ¥¹…Ñ¥½¸ˆ°(€€€€€€€¥µ…”è€ˆˆ°(€€€€€€€ÁÉ¥”è€À°(€€€€€€€‰•ÍÑQ¥µ”è€‰¡•¬±½…°Í•…Í½¹…°½¹‘¥Ñ¥½¹Ìˆ°(€€€€€€€‘•ÍÉ¥ÁÑ¥½¸è€‰‘É…™ĞÉ½ÕÑ”É•…‘äÑ¼‰”Á•ÉÍ½¹…±¥é•İ¥Ñ Ù•É¥™¥•±½…°Á±…•Ì¸ˆ°(€€€€€€€…Ñ•½Éäè€‰áÁ±½É”ˆ°(€€€€€€€µ…Á1…‰•°è€‰±½…°‘¥Í½Ù•ÉäÉ½ÕÑ”ˆ°(€€€€€€€Ñ¡•µ•ÌèÁ±…¸¹¥¹Ñ•É•ÍÑÌ°(€€€€€€€±½…Ñ¥½¸èÁ±…¸¹‘•ÍÑ¥¹…Ñ¥½¹1½…Ñ¥½¸€üüì±…Ğè€À°±¹œè€Àô°(€€€€€€€…Ñ¥Ù¥Ñ¥•Ìèmt°(€€€€€ôì(€½¹ÍĞ‘…å½Õ¹Ğ€ô•ÑQÉ¥Á…åÌ¡Á±…¸¹ÍÑ…ÉÑ…Ñ”°Á±…¸¹•¹‘…Ñ”¤ì(€€¼¼=¹±äÕÍ”‘•ÍÑ¥¹…Ñ¥½¸µ…ÕÑ¡½É•…Ñ¥Ù¥Ñ¥•Ì¸•¹•É¥Œ™…±±‰…¬ÍÑ½ÁÌµ…‘”(€€¼¼Õ¹É•±…Ñ•¥Ñ¥•Ì±½½¬¥‘•¹Ñ¥…°…¹™…±Í•±ä¥µÁ±¥•±½…°É•Í•…É ¸(€½¹ÍĞÑ•µÁ±…Ñ•Ì€ô‘•ÍÑ¥¹…Ñ¥½¸¹…Ñ¥Ù¥Ñ¥•Ìì(€½¹ÍĞÍ•±•Ñ•‘Q¡•µ•Ì€ô¹•ÜM•Ğ¡Á±…¸¹¥¹Ñ•É•ÍÑÌ¤ì(€½¹ÍĞÉ½ÕÑ•A½½°€ôl(€€€€¸¸¹Ñ•µÁ±…Ñ•Ì¹™¥±Ñ•È¡…Ñ¥Ù¥Ñä€ôø…Ñ¥Ù¥Ñä¹…Ñ•½Éä€ôôô€‰½½ˆñğÍ•±•Ñ•‘Q¡•µ•Ì¹¡…Ì¡…Ñ¥Ù¥Ñä¹…Ñ•½Éä…Ì%¹Ñ•É•ÍĞ¤¤°(€€€€¸¸¹Ñ•µÁ±…Ñ•Ì¹™¥±Ñ•È¡…Ñ¥Ù¥Ñä€ôø…Ñ¥Ù¥Ñä¹…Ñ•½Éä€„ôô€‰½½ˆ€˜˜€…Í•±•Ñ•‘Q¡•µ•Ì¹¡…Ì¡…Ñ¥Ù¥Ñä¹…Ñ•½Éä…Ì%¹Ñ•É•ÍĞ¤¤°(€tì(€½¹ÍĞÑ…É•ÑÑ¥Ù¥Ñ¥•Ì€ôÁ±…¸¹ÑÉ…Ù•±MÑå±”€ôôô€‰I•±…á•ˆ€ü€Ğ€èÁ±…¸¹ÑÉ…Ù•±MÑå±”€ôôô€‰A…­•ˆ€ü€Ø€è€Ôì(€½¹ÍĞÁ±…¹¹•‘Ñ¥Ù¥Ñå½Õ¹Ğ€ô5…Ñ ¹µ¥¸¡É½ÕÑ•A½½°¹±•¹Ñ °‘…å½Õ¹Ğ€¨Ñ…É•ÑÑ¥Ù¥Ñ¥•Ì¤ì(€½¹ÍĞ…Ñ¥Ù¥Ñ¥•ÍA•É…ä€ô5…Ñ ¹•¥°¡Á±…¹¹•‘Ñ¥Ù¥Ñå½Õ¹Ğ€¼‘…å½ÕºÚîÆ­y