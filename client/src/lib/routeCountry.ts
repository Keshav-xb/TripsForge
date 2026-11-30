const COUNTRY_NAME_BY_CODE: Record<string, string> = {
  IN: "india", US: "united states", GB: "united kingdom", AE: "united arab emirates",
  JP: "japan", KR: "south korea", KP: "north korea", CA: "canada", AU: "australia",
  NZ: "new zealand", SG: "singapore", MY: "malaysia", TH: "thailand", ID: "indonesia",
  VN: "vietnam", CN: "china", TW: "taiwan", HK: "hong kong", NP: "nepal", BT: "bhutan",
  BD: "bangladesh", PK: "pakistan", LK: "sri lanka", QA: "qatar", SA: "saudi arabia",
  TR: "turkey", FR: "france", DE: "germany", IT: "italy", ES: "spain", NL: "netherlands",
  CH: "switzerland", AT: "austria", GR: "greece", PT: "portugal", IE: "ireland",
  SE: "sweden", NO: "norway", DK: "denmark", FI: "finland", IS: "iceland",
};

const COUNTRY_ALIASES: Record<string, string> = {
  usa: "united states", us: "united states", "united states of america": "united states",
  uk: "united kingdom", gb: "united kingdom", "great britain": "united kingdom", england: "united kingdom",
  uae: "united arab emirates", ae: "united arab emirates", in: "india",
  turkiye: "turkey", "türkiye": "turkey",
  "republic of korea": "south korea", "korea, republic of": "south korea",
};

export function countryFromLabel(label: string): string | undefined {
  const parts = label.split(",").map(part => part.trim()).filter(Boolean);
  if (parts.length < 2) return undefined;
  const raw = parts[parts.length - 1].toLowerCase().replace(/\./g, "");
  const suffix = parts.slice(-2).join(", ").toLowerCase().replace(/\./g, "");
  const normalized = COUNTRY_ALIASES[suffix] ?? COUNTRY_ALIASES[raw] ?? raw;
  return COUNTRY_NAME_BY_CODE[normalized.toUpperCase()] ?? normalized;
}

export function isIndiaRoute(origin: string, destination: string): boolean {
  return countryFromLabel(origin) === "india" && countryFromLabel(destination) === "india";
}

export function isInternationalRoute(origin: string, destination: string): boolean {
  const originCountry = countryFromLabel(origin);
  const destinationCountry = countryFromLabel(destination);
  return Boolean(originCountry && destinationCountry && originCountry !== destinationCountry);
}
