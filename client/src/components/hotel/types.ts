export type HotelPhoto = {
  url: string;
  caption?: string | null;
  source?: "nuitee" | "travelpayouts" | "official_site";
};

export type HotelNearbyPlace = {
  name: string;
  category?: string | null;
  distanceMeters?: number | null;
};

export type HotelRate = {
  provider: "nuitee" | "travelpayouts" | "agoda" | "booking" | "expedia";
  roomName: string;
  boardBasis: string | null;
  refundable: boolean | null;
  checkIn: string;
  checkOut: string;
  guests: number;
  currency: string;
  basePrice: number | null;
  taxesAndFees: number | null;
  totalPrice: number;
  deepLinkUrl: string | null;
  isVerified: boolean;
  fetchedAt: string;
};

export type HotelReview = {
  id: string;
  sourcePlatform: "tripsforge" | "google" | "tripadvisor" | "booking";
  externalReviewId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  rating: number;
  title: string | null;
  body: string;
  travelerType: string | null;
  publishedAt: string | null;
  sourceUrl: string | null;
  helpfulCount: number;
  isVerified: boolean;
};

export type PartnerLink = {
  provider: "agoda" | "booking" | "expedia" | "hotellook";
  label: string;
  redirectUrl: string;
  rawUrl: string;
};

export type OutboundReviewLink = {
  platform: "google" | "tripadvisor" | "booking";
  label: string;
  url: string;
};

export type VerifiedHotel = {
  id: string;
  slug: string;
  name: string;
  city: string;
  country: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  officialWebsiteUrl: string | null;
  nuiteeHotelId: string | null;
  travelpayoutsHotelId: string | null;
  bookingHotelUrl: string | null;
  agodaHotelUrl: string | null;
  expediaHotelUrl: string | null;
  ratingValue: number | null;
  ratingCount: number | null;
  phone: string | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  amenities: string[];
  photos: HotelPhoto[];
  nearbyPlaces: HotelNearbyPlace[];
  metadataSourceUrl: string | null;
  metadataFetchedAt: string | null;
};

export type OfficialSiteOffer = {
  priceRange: string | null;
  offerPrice: number | null;
  offerCurrency: string | null;
  offerUrl: string | null;
};

export type VerifiedHotelBundle = {
  hotel: VerifiedHotel;
  query: {
    checkIn: string;
    checkOut: string;
    guests: number;
    currency: string;
  };
  rates: HotelRate[];
  partnerLinks: PartnerLink[];
  outboundReviewLinks: OutboundReviewLink[];
  reviews: HotelReview[];
  providerStatus: {
    nuitee: "ok" | "empty" | "error" | "unconfigured" | "cached";
    travelpayouts: "ok" | "empty" | "error" | "unconfigured" | "cached";
    officialSite: "ok" | "empty" | "error" | "blocked_robots" | "unconfigured" | "cached";
  };
  officialSiteOffer?: OfficialSiteOffer | null;
  lastUpdatedAt: string;
};

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

export function diffNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1;
  return Math.max(1, Math.round((end - start) / (24 * 60 * 60 * 1000)));
}

export function formatStayDate(iso: string): string {
  const ms = Date.parse(`${iso}T12:00:00Z`);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const diffMin = Math.max(0, Math.round((Date.now() - ms) / 60_000));
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.round(diffHr / 24)}d ago`;
}

export function formatDistanceMeters(meters: number | null | undefined): string {
  if (typeof meters !== "number" || !Number.isFinite(meters) || meters < 0) return "";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function hasBreakfastIncluded(boardBasis: string | null): boolean {
  if (!boardBasis) return false;
  const lower = boardBasis.toLowerCase();
  return (
    lower.includes("breakfast") ||
    lower.includes("bb") ||
    lower.includes("half board") ||
    lower.includes("full board") ||
    lower.includes("all inclusive")
  );
}

