/** Destination-aware emergency contact numbers for Travel Guardian. */

export type EmergencyNumber = { label: string; number: string };

export type EmergencyDirectoryEntry = {
  countryLabel: string;
  verified: boolean;
  numbers: EmergencyNumber[];
};

type Matcher = {
  keywords: string[];
  entry: EmergencyDirectoryEntry;
};

const EMERGENCY_DIRECTORY: Matcher[] = [
  {
    keywords: ["india", "jaipur", "goa", "manali", "kerala", "srinagar", "delhi", "mumbai", "bengaluru", "bangalore", "udaipur", "rishikesh", "varanasi", "kolkata", "chennai", "hyderabad", "leh", "ladakh", "meghalaya", "shillong", "shimla", "kochi", "agra"],
    entry: {
      countryLabel: "India",
      verified: true,
      numbers: [
        { label: "National emergency", number: "112" },
        { label: "Police", number: "100" },
        { label: "Ambulance", number: "108" },
      ],
    },
  },
  {
    keywords: ["united states", "usa", "u.s.", "new york", "los angeles", "san francisco", "chicago", "miami", "seattle", "boston", "canada", "toronto", "vancouver", "montreal"],
    entry: {
      countryLabel: "United States / Canada",
      verified: true,
      numbers: [{ label: "Emergency (Police, Fire, Medical)", number: "911" }],
    },
  },
  {
    keywords: ["united kingdom", "uk", "england", "scotland", "wales", "london", "edinburgh", "manchester"],
    entry: {
      countryLabel: "United Kingdom",
      verified: true,
      numbers: [
        { label: "Emergency (Police, Fire, Medical)", number: "999" },
        { label: "Non-emergency medical (NHS)", number: "111" },
      ],
    },
  },
  {
    keywords: ["japan", "tokyo", "kyoto", "osaka", "kanazawa", "sapporo", "hiroshima", "fukuoka", "nara", "hakone", "takayama"],
    entry: {
      countryLabel: "Japan",
      verified: true,
      numbers: [
        { label: "Police", number: "110" },
        { label: "Fire & ambulance", number: "119" },
      ],
    },
  },
  {
    keywords: ["australia", "sydney", "melbourne", "brisbane", "perth", "adelaide"],
    entry: {
      countryLabel: "Australia",
      verified: true,
      numbers: [{ label: "Emergency (Police, Fire, Medical)", number: "000" }],
    },
  },
  {
    keywords: ["new zealand", "auckland", "queenstown", "wellington", "christchurch"],
    entry: {
      countryLabel: "New Zealand",
      verified: true,
      numbers: [{ label: "Emergency (Police, Fire, Medical)", number: "111" }],
    },
  },
  {
    keywords: ["singapore"],
    entry: {
      countryLabel: "Singapore",
      verified: true,
      numbers: [
        { label: "Police", number: "999" },
        { label: "Ambulance & fire", number: "995" },
      ],
    },
  },
  {
    keywords: ["united arab emirates", "uae", "dubai", "abu dhabi", "sharjah"],
    entry: {
      countryLabel: "United Arab Emirates",
      verified: true,
      numbers: [
        { label: "Police", number: "999" },
        { label: "Ambulance", number: "998" },
        { label: "Fire", number: "997" },
      ],
    },
  },
  {
    keywords: ["thailand", "bangkok", "phuket", "chiang mai", "krabi", "pattaya"],
    entry: {
      countryLabel: "Thailand",
      verified: true,
      numbers: [
        { label: "Police", number: "191" },
        { label: "Medical emergency", number: "1669" },
        { label: "Tourist police", number: "1155" },
      ],
    },
  },
  {
    keywords: ["indonesia", "bali", "denpasar", "ubud", "jakarta", "yogyakarta", "lombok"],
    entry: {
      countryLabel: "Indonesia",
      verified: true,
      numbers: [
        { label: "National emergency", number: "112" },
        { label: "Police", number: "110" },
        { label: "Ambulance", number: "118" },
      ],
    },
  },
  {
    keywords: ["vietnam", "hanoi", "ho chi minh", "da nang", "hoi an"],
    entry: {
      countryLabel: "Vietnam",
      verified: true,
      numbers: [
        { label: "Police", number: "113" },
        { label: "Fire", number: "114" },
        { label: "Ambulance", number: "115" },
      ],
    },
  },
  {
    keywords: ["south korea", "korea", "seoul", "busan", "jeju"],
    entry: {
      countryLabel: "South Korea",
      verified: true,
      numbers: [
        { label: "Police", number: "112" },
        { label: "Fire & ambulance", number: "119" },
      ],
    },
  },
  {
    keywords: ["nepal", "kathmandu", "pokhara"],
    entry: {
      countryLabel: "Nepal",
      verified: true,
      numbers: [
        { label: "Police", number: "100" },
        { label: "Ambulance", number: "102" },
      ],
    },
  },
  {
    keywords: ["sri lanka", "colombo", "kandy", "galle"],
    entry: {
      countryLabel: "Sri Lanka",
      verified: true,
      numbers: [
        { label: "Police", number: "119" },
        { label: "Ambulance", number: "1990" },
      ],
    },
  },
  {
    keywords: ["maldives", "male"],
    entry: {
      countryLabel: "Maldives",
      verified: true,
      numbers: [
        { label: "Police", number: "119" },
        { label: "Medical emergency", number: "102" },
      ],
    },
  },
  {
    keywords: ["south africa", "cape town", "johannesburg", "durban"],
    entry: {
      countryLabel: "South Africa",
      verified: true,
      numbers: [
        { label: "Mobile emergency", number: "112" },
        { label: "Police", number: "10111" },
        { label: "Ambulance", number: "10177" },
      ],
    },
  },
  {
    keywords: ["france", "paris", "lyon", "nice", "marseille", "germany", "berlin", "munich", "italy", "rome", "milan", "venice", "florence", "spain", "madrid", "barcelona", "seville", "portugal", "lisbon", "porto", "netherlands", "amsterdam", "belgium", "brussels", "austria", "vienna", "salzburg", "switzerland", "zurich", "geneva", "interlaken", "greece", "athens", "santorini", "czech", "prague", "ireland", "dublin", "sweden", "stockholm", "norway", "oslo", "denmark", "copenhagen", "finland", "helsinki", "iceland", "reykjavik", "poland", "krakow", "hungary", "budapest", "croatia", "dubrovnik", "turkiye", "turkey", "istanbul", "cappadocia"],
    entry: {
      countryLabel: "Europe (112 network)",
      verified: true,
      numbers: [{ label: "European emergency", number: "112" }],
    },
  },
];

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(normalized: string, keyword: string) {
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegex(keyword)}(?:$|[^a-z0-9])`, "i").test(normalized);
}

export function getEmergencyNumbers(destination: string): EmergencyDirectoryEntry {
  const normalized = destination.trim().toLowerCase();
  if (normalized) {
    for (const item of EMERGENCY_DIRECTORY) {
      if (item.keywords.some(keyword => matchesKeyword(normalized, keyword))) {
        return item.entry;
      }
    }
  }
  return {
    countryLabel: "International",
    verified: false,
    numbers: [
      { label: "International GSM emergency (where supported)", number: "112" },
    ],
  };
}
