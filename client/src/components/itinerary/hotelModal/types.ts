import type { GeoPoint } from "@/lib/placeIntelligence";

export type HotelImageItem = {
  url: string;
  caption: string | null;
};

export type HotelPolicyItem = {
  key: string;
  label: string;
  value: string;
};

export type HotelNearbyPlace = {
  name: string;
  category: string | null;
  distanceText: string | null;
};

export type HotelSentiment = {
  categories: Array<{ name: string; score: number }>;
  pros: string[];
  cons: string[];
};

export type HotelFullDetails = {
  hotelId: string;
  name?: string;
  descriptionHtml?: string;
  importantInfoHtml?: string;
  images: HotelImageItem[];
  amenities: string[];
  address?: string;
  neighborhood?: string;
  city?: string;
  country?: string;
  phone?: string;
  email?: string;
  propertyType?: string;
  chain?: string;
  checkInTime?: string;
  checkInUntil?: string;
  checkOutTime?: string;
  location?: GeoPoint;
  stars?: number | null;
  reviewScore?: number | null;
  reviewCount?: number | null;
  policies: HotelPolicyItem[];
  nearbyPlaces: HotelNearbyPlace[];
  sentiment: HotelSentiment | null;
};

export type LiveGuestReview = {
  id: string;
  authorName: string;
  country: string | null;
  travelerType: string | null;
  date: string | null;
  headline: string | null;
  pros: string | null;
  cons: string | null;
  body: string | null;
  score: number | null;
  language: string | null;
  source: string | null;
};

export type ModalPartnerOption = {
  id: string;
  name: string;
  href: string;
  logoId: "booking" | "agoda" | "expedia" | "hotels" | "google" | "tripadvisor";
  pricePerNight: number | null;
  totalPrice: number | null;
  currency: string;
  provenance: string;
  isLowestVerified: boolean;
  ctaLabel: string;
};

/**
 * Detects whether a review text is predominantly English vs another language/script.
 * Never invents translations; used purely for accurate English-first sorting & badges.
 */
export function detectReviewLanguage(review: LiveGuestReview): {
  code: string;
  label: string;
  isEnglish: boolean;
} {
  const sample = [review.headline, review.pros, review.cons, review.body]
    .filter(Boolean)
    .join(" ");

  if (/[\u3040-\u30ff]/.test(sample)) {
    return { code: "ja", label: "Japanese", isEnglish: false };
  }
  if (/[\uac00-\ud7af]/.test(sample)) {
    return { code: "ko", label: "Korean", isEnglish: false };
  }
  if (/[\u4e00-\u9fff]/.test(sample)) {
    const isTraditional = /[繁體臺灣港灣觀]/.test(sample) || review.language === "zh-tw" || review.language === "zh-hk";
    return {
      code: isTraditional ? "zh-TW" : "zh-CN",
      label: isTraditional ? "Traditional Chinese" : "Chinese",
      isEnglish: false,
    };
  }
  if (/[\u0600-\u06ff]/.test(sample)) {
    return { code: "ar", label: "Arabic", isEnglish: false };
  }
  if (/[\u0400-\u04ff]/.test(sample)) {
    return { code: "ru", label: "Russian", isEnglish: false };
  }
  if (/[\u0e00-\u0e7f]/.test(sample)) {
    return { code: "th", label: "Thai", isEnglish: false };
  }
  if (/[\u0900-\u097f]/.test(sample)) {
    return { code: "hi", label: "Hindi", isEnglish: false };
  }

  const rawLang = (review.language || "").toLowerCase();
  if (rawLang && !rawLang.startsWith("en")) {
    const map: Record<string, string> = {
      fr: "French",
      de: "German",
      es: "Spanish",
      it: "Italian",
      pt: "Portuguese",
      nl: "Dutch",
      pl: "Polish",
      tr: "Turkish",
      sv: "Swedish",
      no: "Norwegian",
      da: "Danish",
      fi: "Finnish",
      ja: "Japanese",
      ko: "Korean",
      zh: "Chinese",
      "zh-tw": "Traditional Chinese",
      "zh-cn": "Chinese",
      ar: "Arabic",
      ru: "Russian",
      hi: "Hindi",
      th: "Thai",
    };
    return {
      code: rawLang,
      label: map[rawLang] || rawLang.toUpperCase(),
      isEnglish: false,
    };
  }

  return { code: "en", label: "English", isEnglish: true };
}

export function getScoreColorClasses(score: number | null): string {
  if (score === null) return "bg-[#f6f5f0] text-[#171d1b]";
  if (score >= 9) return "bg-[#163a31] text-white";
  if (score >= 8) return "bg-[#1d4d40] text-white";
  if (score >= 7) return "bg-[#ebf1ee] text-[#1d4d40]";
  if (score >= 5) return "bg-[#f6f5f0] text-[#171d1b]";
  return "bg-[#fdf1ed] text-[#7f2814]";
}

export function formatScoreLabel(score: number | null | undefined): string {
  if (!score || score <= 0) return "";
  if (score >= 9.2) return "Exceptional";
  if (score >= 8.6) return "Superb";
  if (score >= 8.0) return "Very good";
  if (score >= 7.0) return "Good";
  return "Reviewed";
}

export function formatCancelDate(raw?: string): string {
  if (!raw?.trim()) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.trim();
  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function categorizeAmenity(label: string): string {
  const l = label.toLowerCase();
  if (/wi-?fi|internet|wireless|business|meeting|conference|fax|photocop/.test(l)) {
    return "Connectivity & Work";
  }
  if (/breakfast|restaurant|bar|lounge|cafe|coffee|tea|dining|room service|kitchen|minibar|refrigerator/.test(l)) {
    return "Food & Drink";
  }
  if (/pool|spa|sauna|gym|fitness|massage|wellness|hot tub|jacuzzi|steam|beach|garden/.test(l)) {
    return "Wellness & Leisure";
  }
  if (/park|garage|valet|shuttle|airport|car hire|bicycle|transfer|taxi|ev charg/.test(l)) {
    return "Transport & Parking";
  }
  if (/front desk|reception|concierge|luggage|laundry|dry clean|housekeep|wake|safe|security|elevator|lift|wheelchair|access|currency|atm/.test(l)) {
    return "Services & Accessibility";
  }
  if (/air condition|heating|tv|shower|bath|toilet|hairdryer|iron|wardrobe|bed|linen|towel|balcony|terrace|soundproof|slipper|kettle|desk/.test(l)) {
    return "Room Features";
  }
  return "General";
}

export function buildGoogleTranslateUrl(text: string): string {
  return `https://translate.google.com/?sl=auto&tl=en&text=${encodeURIComponent(text.slice(0, 1200))}&op=translate`;
}
