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
