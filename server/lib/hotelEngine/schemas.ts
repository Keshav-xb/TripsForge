import { z } from "zod";

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date");

export const HotelPhotoSchema = z.object({
  url: z.string().url(),
  caption: z.string().nullable().optional(),
  source: z.enum(["nuitee", "travelpayouts", "official_site"]).optional(),
});

export const HotelNearbyPlaceSchema = z.object({
  name: z.string().min(1),
  category: z.string().nullable().optional(),
  distanceMeters: z.number().nonnegative().nullable().optional(),
});

export const HotelRateSnapshotSchema = z.object({
  provider: z.enum(["nuitee", "travelpayouts", "agoda", "booking", "expedia"]),
  roomName: z.string().min(1),
  boardBasis: z.string().nullable(),
  refundable: z.boolean().nullable(),
  checkIn: IsoDateSchema,
  checkOut: IsoDateSchema,
  guests: z.number().int().min(1).max(16),
  currency: z.string().min(3).max(3),
  basePrice: z.number().nonnegative().nullable(),
  taxesAndFees: z.number().nonnegative().nullable(),
  totalPrice: z.number().positive(),
  deepLinkUrl: z.string().url().nullable(),
  isVerified: z.boolean(),
  fetchedAt: z.string(),
});

export const HotelReviewSchema = z.object({
  id: z.string().uuid(),
  sourcePlatform: z.enum(["tripsforge", "google", "tripadvisor", "booking"]),
  externalReviewId: z.string().min(1),
  authorName: z.string().min(1),
  authorAvatarUrl: z.string().url().nullable(),
  rating: z.number().int().min(1).max(5),
  title: z.string().nullable(),
  body: z.string().min(1),
  travelerType: z.string().nullable(),
  publishedAt: z.string().nullable(),
  sourceUrl: z.string().url().nullable(),
  helpfulCount: z.number().int().nonnegative(),
  isVerified: z.boolean(),
});

export const PartnerLinkSchema = z.object({
  provider: z.enum(["agoda", "booking", "expedia", "hotellook"]),
  label: z.string().min(1),
  redirectUrl: z.string().min(1),
  rawUrl: z.string().url(),
});

export const OutboundReviewLinkSchema = z.object({
  platform: z.enum(["google", "tripadvisor", "booking"]),
  label: z.string().min(1),
  url: z.string().url(),
});

export const ProviderStatusSchema = z.object({
  nuitee: z.enum(["ok", "empty", "error", "unconfigured", "cached"]),
  travelpayouts: z.enum(["ok", "empty", "error", "unconfigured", "cached"]),
  officialSite: z.enum(["ok", "empty", "error", "blocked_robots", "unconfigured", "cached"]),
});

export const VerifiedHotelSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
  address: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  officialWebsiteUrl: z.string().url().nullable(),
  nuiteeHotelId: z.string().nullable(),
  travelpayoutsHotelId: z.string().nullable(),
  bookingHotelUrl: z.string().url().nullable(),
  agodaHotelUrl: z.string().url().nullable(),
  expediaHotelUrl: z.string().url().nullable(),
  ratingValue: z.number().min(0).max(10).nullable(),
  ratingCount: z.number().int().nonnegative().nullable(),
  phone: z.string().nullable(),
  checkInTime: z.string().nullable(),
  checkOutTime: z.string().nullable(),
  amenities: z.array(z.string()),
  photos: z.array(HotelPhotoSchema),
  nearbyPlaces: z.array(HotelNearbyPlaceSchema),
  metadataSourceUrl: z.string().url().nullable(),
  metadataFetchedAt: z.string().nullable(),
});

export const OfficialSiteOfferSchema = z.object({
  priceRange: z.string().nullable(),
  offerPrice: z.number().positive().nullable(),
  offerCurrency: z.string().min(3).max(3).nullable(),
  offerUrl: z.string().url().nullable(),
});

export const VerifiedHotelBundleSchema = z.object({
  hotel: VerifiedHotelSchema,
  query: z.object({
    checkIn: IsoDateSchema,
    checkOut: IsoDateSchema,
    guests: z.number().int().min(1).max(16),
    currency: z.string().min(3).max(3),
  }),
  rates: z.array(HotelRateSnapshotSchema),
  partnerLinks: z.array(PartnerLinkSchema),
  outboundReviewLinks: z.array(OutboundReviewLinkSchema),
  reviews: z.array(HotelReviewSchema),
  providerStatus: ProviderStatusSchema,
  officialSiteOffer: OfficialSiteOfferSchema.nullable().optional(),
  lastUpdatedAt: z.string(),
});

export const AdminHotelUpsertSchema = z.object({
  slug: z.string().min(2).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(2).max(200),
  city: z.string().min(2).max(120),
  country: z.string().min(2).max(120),
  address: z.string().max(400).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  official_website_url: z.string().url().nullable().optional(),
  nuitee_hotel_id: z.string().min(1).max(120).nullable().optional(),
  travelpayouts_hotel_id: z.string().min(1).max(120).nullable().optional(),
  booking_hotel_url: z.string().url().nullable().optional(),
  agoda_hotel_url: z.string().url().nullable().optional(),
  expedia_hotel_url: z.string().url().nullable().optional(),
  phone: z.string().max(60).nullable().optional(),
  check_in_time: z.string().max(40).nullable().optional(),
  check_out_time: z.string().max(40).nullable().optional(),
});

export const WaitlistPayloadSchema = z.object({
  hotelId: z.string().uuid(),
  email: z.string().trim().email().max(254),
  checkIn: IsoDateSchema.nullable().optional(),
  checkOut: IsoDateSchema.nullable().optional(),
  guests: z.number().int().min(1).max(16).nullable().optional(),
});

export type VerifiedHotelBundle = z.infer<typeof VerifiedHotelBundleSchema>;
export type VerifiedHotel = z.infer<typeof VerifiedHotelSchema>;
export type HotelRateSnapshot = z.infer<typeof HotelRateSnapshotSchema>;
export type HotelReview = z.infer<typeof HotelReviewSchema>;
export type PartnerLink = z.infer<typeof PartnerLinkSchema>;
export type OutboundReviewLink = z.infer<typeof OutboundReviewLinkSchema>;
export type HotelPhoto = z.infer<typeof HotelPhotoSchema>;
export type HotelNearbyPlace = z.infer<typeof HotelNearbyPlaceSchema>;
export type AdminHotelUpsert = z.infer<typeof AdminHotelUpsertSchema>;
