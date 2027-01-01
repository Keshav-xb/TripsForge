import type { HotelPhoto, HotelRateSnapshot } from "../schemas.js";

export type ProviderFetchOutcome<T> = {
  status: "ok" | "empty" | "error" | "blocked_robots" | "unconfigured";
  data: T;
  sourceUrl: string | null;
  httpStatus: number | null;
  errorMessage: string | null;
};

export type NuiteeHotelMetadata = {
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  ratingValue: number | null;
  ratingCount: number | null;
  amenities: string[];
  photos: HotelPhoto[];
};

export type NuiteeProviderResult = {
  rates: HotelRateSnapshot[];
  metadata: NuiteeHotelMetadata | null;
};

export type OfficialSiteMetadata = {
  checkInTime: string | null;
  checkOutTime: string | null;
  telephone: string | null;
  amenities: string[];
  priceRange: string | null;
  offerPrice: number | null;
  offerCurrency: string | null;
  offerUrl: string | null;
};
