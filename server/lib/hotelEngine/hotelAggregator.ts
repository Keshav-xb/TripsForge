import {
  buildOutboundReviewLinks,
  buildPartnerLinks,
} from "./affiliateLinks.js";
import { fetchNuiteeHotelBundle } from "./providers/nuiteeRates.js";
import { scrapeOfficialHotelSite } from "./providers/officialSiteScraper.js";
import { fetchTravelpayoutsRates } from "./providers/travelpayouts.js";
import {
  VerifiedHotelBundleSchema,
  type HotelNearbyPlace,
  type HotelPhoto,
  type HotelRateSnapshot,
  type HotelReview,
  type VerifiedHotel,
  type VerifiedHotelBundle,
} from "./schemas.js";
import { getHotelEngineAdminClient, getHotelEnginePublicClient } from "./supabaseAdmin.js";

const RATE_TTL_MS = 15 * 60 * 1000;
const METADATA_TTL_MS = 6 * 60 * 60 * 1000;

export function getDefaultStayQuery(): { checkIn: string; checkOut: string; guests: number; currency: string } {
  const start = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 2 * 24 * 60 * 60 * 1000);
  return {
    checkIn: start.toISOString().slice(0, 10),
    checkOut: end.toISOString().slice(0, 10),
    guests: 2,
    currency: "INR",
  };
}

function mapHotelRow(row: Record<string, unknown>): VerifiedHotel {
  const amenities = Array.isArray(row.amenities)
    ? row.amenities.filter((a): a is string => typeof a === "string" && a.trim().length > 0)
    : [];
  const photos = Array.isArray(row.photos)
    ? (row.photos.filter((p) => p && typeof p === "object" && typeof (p as Record<string, unknown>).url === "string") as HotelPhoto[])
    : [];
  const nearbyPlaces = Array.isArray(row.nearby_places)
    ? (row.nearby_places.filter((n) => n && typeof n === "object" && typeof (n as Record<string, unknown>).name === "string") as HotelNearbyPlace[])
    : [];

  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    city: String(row.city),
    country: String(row.country),
    address: typeof row.address === "string" ? row.address : null,
    latitude: typeof row.latitude === "number" ? row.latitude : null,
    longitude: typeof row.longitude === "number" ? row.longitude : null,
    officialWebsiteUrl: typeof row.official_website_url === "string" ? row.official_website_url : null,
    nuiteeHotelId: typeof row.nuitee_hotel_id === "string" ? row.nuitee_hotel_id : null,
    travelpayoutsHotelId: typeof row.travelpayouts_hotel_id === "string" ? row.travelpayouts_hotel_id : null,
    bookingHotelUrl: typeof row.booking_hotel_url === "string" ? row.booking_hotel_url : null,
    agodaHotelUrl: typeof row.agoda_hotel_url === "string" ? row.agoda_hotel_url : null,
    expediaHotelUrl: typeof row.expedia_hotel_url === "string" ? row.expedia_hotel_url : null,
    ratingValue: row.rating_value !== null && row.rating_value !== undefined ? Number(row.rating_value) : null,
    ratingCount: row.rating_count !== null && row.rating_count !== undefined ? Number(row.rating_count) : null,
    phone: typeof row.phone === "string" ? row.phone : null,
    checkInTime: typeof row.check_in_time === "string" ? row.check_in_time : null,
    checkOutTime: typeof row.check_out_time === "string" ? row.check_out_time : null,
    amenities,
    photos,
    nearbyPlaces,
    metadataSourceUrl: typeof row.metadata_source_url === "string" ? row.metadata_source_url : null,
    metadataFetchedAt: typeof row.metadata_fetched_at === "string" ? row.metadata_fetched_at : null,
  };
}

function mapReviewRow(row: Record<string, unknown>): HotelReview {
  return {
    id: String(row.id),
    sourcePlatform: row.source_platform as HotelReview["sourcePlatform"],
    externalReviewId: String(row.external_review_id),
    authorName: String(row.author_name),
    authorAvatarUrl: typeof row.author_avatar_url === "string" ? row.author_avatar_url : null,
    rating: Number(row.rating),
    title: typeof row.title === "string" ? row.title : null,
    body: String(row.body),
    travelerType: typeof row.traveler_type === "string" ? row.traveler_type : null,
    publishedAt: typeof row.published_at === "string" ? row.published_at : null,
    sourceUrl: typeof row.source_url === "string" ? row.source_url : null,
    helpfulCount: typeof row.helpful_count === "number" ? row.helpful_count : 0,
    isVerified: Boolean(row.is_verified),
  };
}

function mapRateRow(row: Record<string, unknown>): HotelRateSnapshot {
  return {
    provider: row.provider as HotelRateSnapshot["provider"],
    roomName: String(row.room_name),
    boardBasis: typeof row.board_basis === "string" ? row.board_basis : null,
    refundable: typeof row.refundable === "boolean" ? row.refundable : null,
    checkIn: String(row.check_in),
    checkOut: String(row.check_out),
    guests: Number(row.guests),
    currency: String(row.currency),
    basePrice: row.base_price !== null && row.base_price !== undefined ? Number(row.base_price) : null,
    taxesAndFees: row.taxes_and_fees !== null && row.taxes_and_fees !== undefined ? Number(row.taxes_and_fees) : null,
    totalPrice: Number(row.total_price),
    deepLinkUrl: typeof row.deep_link_url === "string" ? row.deep_link_url : null,
    isVerified: Boolean(row.is_verified),
    fetchedAt: String(row.fetched_at),
  };
}

export async function getVerifiedHotelBundle(args: {
  slug: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  currency?: string;
  forceRefresh?: boolean;
}): Promise<VerifiedHotelBundle | null> {
  const supabase = getHotelEnginePublicClient();
  if (!supabase) return null;

  const admin = getHotelEngineAdminClient();
  const defaults = getDefaultStayQuery();
  const checkIn = args.checkIn || defaults.checkIn;
  const checkOut = args.checkOut || defaults.checkOut;
  const guests = args.guests || defaults.guests;
  const currency = (args.currency || defaults.currency).toUpperCase().slice(0, 3);

  const { data: hotelRow, error: hotelError } = await supabase
    .from("hotels")
    .select("*")
    .eq("slug", args.slug)
    .maybeSingle();

  if (hotelError || !hotelRow) return null;

  let hotel = mapHotelRow(hotelRow as Record<string, unknown>);
  const nowMs = Date.now();
  const freshSince = new Date(nowMs - RATE_TTL_MS).toISOString();

  // Read cached verified rates (15-min TTL)
  let rates: HotelRateSnapshot[] = [];
  if (!args.forceRefresh) {
    const { data: cachedRates } = await supabase
      .from("hotel_rate_snapshots")
      .select("*")
      .eq("hotel_id", hotel.id)
      .eq("check_in", checkIn)
      .eq("check_out", checkOut)
      .eq("guests", guests)
      .eq("is_verified", true)
      .gte("fetched_at", freshSince)
      .order("total_price", { ascending: true });

    if (cachedRates && cachedRates.length > 0) {
      rates = cachedRates.map((r) => mapRateRow(r as Record<string, unknown>));
    }
  }

  const metadataAgeMs = hotel.metadataFetchedAt ? nowMs - Date.parse(hotel.metadataFetchedAt) : Number.POSITIVE_INFINITY;
  const needsMetadataRefresh = args.forceRefresh || metadataAgeMs > METADATA_TTL_MS;

  const providerStatus: VerifiedHotelBundle["providerStatus"] = {
    nuitee: rates.some((r) => r.provider === "nuitee") ? "cached" : "unconfigured",
    travelpayouts: rates.some((r) => r.provider === "travelpayouts") ? "cached" : "unconfigured",
    officialSite: needsMetadataRefresh ? "unconfigured" : "cached",
  };

  let officialSiteOffer: VerifiedHotelBundle["officialSiteOffer"] = null;

  if (rates.length === 0 || needsMetadataRefresh) {
    const [nuiteeOutcome, tpOutcome, siteOutcome] = await Promise.all([
      rates.length === 0 || needsMetadataRefresh
        ? fetchNuiteeHotelBundle({
            nuiteeHotelId: hotel.nuiteeHotelId,
            checkIn,
            checkOut,
            guests,
            currency,
            includeMetadata: needsMetadataRefresh,
          })
        : Promise.resolve(null),
      rates.length === 0
        ? fetchTravelpayoutsRates({
            travelpayoutsHotelId: hotel.travelpayoutsHotelId,
            hotelName: hotel.name,
            city: hotel.city,
            checkIn,
            checkOut,
            guests,
            currency,
          })
        : Promise.resolve(null),
      needsMetadataRefresh
        ? scrapeOfficialHotelSite(hotel.officialWebsiteUrl)
        : Promise.resolve(null),
    ]);

    const freshRates: HotelRateSnapshot[] = [];
    if (nuiteeOutcome) {
      providerStatus.nuitee =
        nuiteeOutcome.status === "blocked_robots" ? "error" : nuiteeOutcome.status;
      freshRates.push(...nuiteeOutcome.data.rates);
      if (admin && nuiteeOutcome.status !== "unconfigured") {
        await admin.from("hotel_source_fetches").insert({
          hotel_id: hotel.id,
          provider: "nuitee",
          source_url: nuiteeOutcome.sourceUrl,
          status: nuiteeOutcome.status,
          http_status: nuiteeOutcome.httpStatus,
          error_message: nuiteeOutcome.errorMessage,
        });
      }
    }

    if (tpOutcome) {
      providerStatus.travelpayouts =
        tpOutcome.status === "blocked_robots" ? "error" : tpOutcome.status;
      freshRates.push(...tpOutcome.data);
      if (admin && tpOutcome.status !== "unconfigured") {
        await admin.from("hotel_source_fetches").insert({
          hotel_id: hotel.id,
          provider: "travelpayouts",
          source_url: tpOutcome.sourceUrl,
          status: tpOutcome.status,
          http_status: tpOutcome.httpStatus,
          error_message: tpOutcome.errorMessage,
        });
      }
    }

    if (siteOutcome) {
      providerStatus.officialSite = siteOutcome.status;
      if (
        siteOutcome.data &&
        (siteOutcome.data.priceRange || siteOutcome.data.offerPrice !== null)
      ) {
        officialSiteOffer = {
          priceRange: siteOutcome.data.priceRange,
          offerPrice: siteOutcome.data.offerPrice,
          offerCurrency: siteOutcome.data.offerCurrency,
          offerUrl: siteOutcome.data.offerUrl || siteOutcome.sourceUrl,
        };
      }
      if (admin && siteOutcome.status !== "unconfigured") {
        await admin.from("hotel_source_fetches").insert({
          hotel_id: hotel.id,
          provider: "official_site",
          source_url: siteOutcome.sourceUrl,
          status: siteOutcome.status,
          http_status: siteOutcome.httpStatus,
          error_message: siteOutcome.errorMessage,
        });
      }
    }

    // Persist fresh verified rates via service role only
    if (admin && freshRates.length > 0) {
      await admin.from("hotel_rate_snapshots").insert(
        freshRates.map((r) => ({
          hotel_id: hotel.id,
          provider: r.provider,
          room_name: r.roomName,
          board_basis: r.boardBasis,
          refundable: r.refundable,
          check_in: r.checkIn,
          check_out: r.checkOut,
          guests: r.guests,
          currency: r.currency,
          base_price: r.basePrice,
          taxes_and_fees: r.taxesAndFees,
          total_price: r.totalPrice,
          deep_link_url: r.deepLinkUrl,
          is_verified: true,
          fetched_at: r.fetchedAt,
        }))
      );
    }

    if (freshRates.length > 0) {
      rates = freshRates.sort((a, b) => a.totalPrice - b.totalPrice);
    }

    // Merge official site JSON-LD / Nuitée metadata into hotel record
    if (needsMetadataRefresh && admin) {
      const nuiteeMeta = nuiteeOutcome?.data.metadata ?? null;
      const siteMeta = siteOutcome?.data ?? null;
      const mergedAmenities = Array.from(
        new Set([...hotel.amenities, ...(nuiteeMeta?.amenities ?? []), ...(siteMeta?.amenities ?? [])])
      ).slice(0, 50);

      const updatePayload: Record<string, unknown> = {
        amenities: mergedAmenities,
        metadata_fetched_at: new Date().toISOString(),
        metadata_source_url: siteOutcome?.sourceUrl || nuiteeOutcome?.sourceUrl || hotel.metadataSourceUrl,
      };
      if (!hotel.address && nuiteeMeta?.address) updatePayload.address = nuiteeMeta.address;
      if (hotel.latitude === null && nuiteeMeta?.latitude !== null && nuiteeMeta?.latitude !== undefined) {
        updatePayload.latitude = nuiteeMeta.latitude;
      }
      if (hotel.longitude === null && nuiteeMeta?.longitude !== null && nuiteeMeta?.longitude !== undefined) {
        updatePayload.longitude = nuiteeMeta.longitude;
      }
      if (!hotel.phone && (siteMeta?.telephone || nuiteeMeta?.phone)) {
        updatePayload.phone = siteMeta?.telephone || nuiteeMeta?.phone;
      }
      if (!hotel.checkInTime && (siteMeta?.checkInTime || nuiteeMeta?.checkInTime)) {
        updatePayload.check_in_time = siteMeta?.checkInTime || nuiteeMeta?.checkInTime;
      }
      if (!hotel.checkOutTime && (siteMeta?.checkOutTime || nuiteeMeta?.checkOutTime)) {
        updatePayload.check_out_time = siteMeta?.checkOutTime || nuiteeMeta?.checkOutTime;
      }
      if (hotel.ratingValue === null && nuiteeMeta?.ratingValue !== null && nuiteeMeta?.ratingValue !== undefined) {
        updatePayload.rating_value = nuiteeMeta.ratingValue;
      }
      if (hotel.ratingCount === null && nuiteeMeta?.ratingCount !== null && nuiteeMeta?.ratingCount !== undefined) {
        updatePayload.rating_count = nuiteeMeta.ratingCount;
      }
      if (hotel.photos.length === 0 && nuiteeMeta && nuiteeMeta.photos.length > 0) {
        updatePayload.photos = nuiteeMeta.photos;
      }

      const { data: updated } = await admin
        .from("hotels")
        .update(updatePayload)
        .eq("id", hotel.id)
        .select("*")
        .maybeSingle();
      if (updated) {
        hotel = mapHotelRow(updated as Record<string, unknown>);
      }
    }
  }

  const { data: reviewRows } = await supabase
    .from("hotel_reviews")
    .select("*")
    .eq("hotel_id", hotel.id)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(20);

  const reviews = (reviewRows || []).map((r) => mapReviewRow(r as Record<string, unknown>));

  const partnerLinks = buildPartnerLinks({
    hotelId: hotel.id,
    hotelName: hotel.name,
    city: hotel.city,
    country: hotel.country,
    checkIn,
    checkOut,
    guests,
    currency,
    agodaHotelUrl: hotel.agodaHotelUrl,
    bookingHotelUrl: hotel.bookingHotelUrl,
    expediaHotelUrl: hotel.expediaHotelUrl,
    travelpayoutsHotelId: hotel.travelpayoutsHotelId,
  });

  const outboundReviewLinks = buildOutboundReviewLinks({
    hotelName: hotel.name,
    city: hotel.city,
    bookingHotelUrl: hotel.bookingHotelUrl,
  });

  const bundle: VerifiedHotelBundle = {
    hotel,
    query: { checkIn, checkOut, guests, currency },
    rates,
    partnerLinks,
    outboundReviewLinks,
    reviews,
    providerStatus,
    officialSiteOffer,
    lastUpdatedAt: new Date().toISOString(),
  };

  return VerifiedHotelBundleSchema.parse(bundle);
}
