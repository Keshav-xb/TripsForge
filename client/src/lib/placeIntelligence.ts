import type { DayPlan } from "./tripData";

export type GeoPoint = { lat: number; lng: number };

export type TransferGuidance = {
  distanceKm: number;
  distanceLabel: string;
  mode: "Walk" | "Local transit or cab" | "Cab or drive";
  durationLabel: string;
  tip: string;
};

export type NearestStopMatch = {
  dayIndex: number;
  dayNumber: number;
  title: string;
  transfer: TransferGuidance;
};

export type ItineraryFit = {
  bestDayIndex: number;
  bestDayNumber: number;
  reason: string;
  nearestStop: NearestStopMatch | null;
};

export type VisitBriefing = {
  suggestedDuration: string;
  bestSlot: string;
  bestTimeToVisit: string;
  entryNote: string;
  rulesAndEtiquette: string[];
  whatToBring: string[];
  pairingTip: string;
};

const isValidPoint = (point?: GeoPoint): point is GeoPoint =>
  Boolean(
    point &&
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lng) &&
      (point.lat !== 0 || point.lng !== 0),
  );

function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * sinLng * sinLng;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function buildTransferGuidance(from: GeoPoint, to: GeoPoint): TransferGuidance | null {
  if (!isValidPoint(from) || !isValidPoint(to)) return null;
  const km = haversineKm(from, to);
  const distanceLabel = km < 1 ? `${Math.max(100, Math.round(km * 1000 / 50) * 50)} m` : `${km.toFixed(1)} km`;

  if (km <= 1.2) {
    const mins = Math.max(4, Math.ceil((km / 4.5) * 60));
    return {
      distanceKm: km,
      distanceLabel,
      mode: "Walk",
      durationLabel: `~${mins} min walk`,
      tip: "Close enough to explore on foot — keep an eye out for cafés and side streets along the way.",
    };
  }
  if (km <= 10) {
    const mins = Math.ceil((km / 20) * 60 + 6);
    return {
      distanceKm: km,
      distanceLabel,
      mode: "Local transit or cab",
      durationLabel: `~${mins} min`,
      tip: "Easy hop via metro, bus, or a short ride-share; allow extra buffer during peak commute hours.",
    };
  }
  const mins = Math.ceil((km / 38) * 60 + 10);
  return {
    distanceKm: km,
    distanceLabel,
    mode: "Cab or drive",
    durationLabel: `~${mins} min`,
    tip: "Outside the immediate center — group it with other nearby sights to save transit time.",
  };
}

/**
 * Evaluates the user's real itinerary days to recommend the smartest day to add this place
 * (closest geographically to an existing stop, or the lightest day to balance pacing).
 */
export function findItineraryFit(
  placeLocation: GeoPoint | undefined,
  days: DayPlan[],
  fallbackDayIndex = 0,
): ItineraryFit {
  if (!days.length) {
    return {
      bestDayIndex: 0,
      bestDayNumber: 1,
      reason: "Start Day 1 with this stop.",
      nearestStop: null,
    };
  }

  let nearestStop: NearestStopMatch | null = null;
  if (isValidPoint(placeLocation)) {
    days.forEach((day, dayIndex) => {
      day.activities.forEach(activity => {
        const transfer = buildTransferGuidance(activity.location as GeoPoint, placeLocation);
        if (!transfer) return;
        if (!nearestStop || transfer.distanceKm < nearestStop.transfer.distanceKm) {
          nearestStop = {
            dayIndex,
            dayNumber: day.day,
            title: activity.title,
            transfer,
          };
        }
      });
    });
  }

  // If an existing stop is within 4 km, group it onto that same day to avoid backtracking.
  const match = nearestStop as NearestStopMatch | null;
  if (match && match.transfer.distanceKm <= 4) {
    return {
      bestDayIndex: match.dayIndex,
      bestDayNumber: match.dayNumber,
      reason: `Sits ${match.transfer.distanceLabel} (${match.transfer.durationLabel}) from ${match.title} on Day ${match.dayNumber} — easy to pair together.`,
      nearestStop: match,
    };
  }

  // Otherwise recommend the lightest day (fewest stops scheduled).
  let lightestIndex = Math.min(fallbackDayIndex, days.length - 1);
  days.forEach((day, index) => {
    if (day.activities.length < days[lightestIndex].activities.length) {
      lightestIndex = index;
    }
  });
  const lightest = days[lightestIndex];
  const count = lightest.activities.length;
  return {
    bestDayIndex: lightestIndex,
    bestDayNumber: lightest.day,
    reason:
      count === 0
        ? `Day ${lightest.day} is open — good anchor stop to build that day around.`
        : `Day ${lightest.day} is your lightest day (${count} ${count === 1 ? "stop" : "stops"}).`,
    nearestStop: match,
  };
}

/**
 * Provides practical, honest planning guidance (timing, duration, etiquette/rules, and pairing advice)
 * tailored to the venue's kind/category without inventing fake live prices or fake schedules.
 */
export function buildVisitBriefing(input: {
  name: string;
  category?: string;
  kind?: string;
  destination?: string;
}): VisitBriefing {
  const haystack = `${input.kind ?? ""} ${input.category ?? ""} ${input.name}`.toLowerCase();
  const isSacred = /temple|shrine|mosque|church|cathedral|monastery|basilica|pagoda|sanctuary|gurdwara|synagogue/.test(haystack);
  const isCastleOrPalace = /castle|fort|palace|citadel|chateau|ruins|archaeological|heritage/.test(haystack);
  const isMuseum = /museum|gallery|exhibition|library|science/.test(haystack);
  const isTheatre = /theatre|theater|opera|concert|arts_centre/.test(haystack);
  const isMarketOrFood = /market|bazaar|restaurant|cafe|food|street_food|bakery|brewery/.test(haystack);
  const isViewpoint = /viewpoint|tower|observatory|deck|bridge|skyline/.test(haystack);
  const isNature = /park|garden|forest|lake|waterfall|beach|reserve|trail|mountain|peak|island|cave|botanical/.test(haystack);
  const isFamily = /zoo|aquarium|theme_park|amusement|water_park|playground/.test(haystack);

  if (isSacred) {
    return {
      suggestedDuration: "45–90 min",
      bestSlot: "Early morning",
      bestTimeToVisit: "Arrive before 9:00 AM for quieter courtyards, softer light, and shorter lines at main halls.",
      entryNote: "Outer grounds are often free; inner halls or special gardens may require a small ticket.",
      rulesAndEtiquette: [
        "Dress modestly — keep shoulders and knees covered inside active prayer areas.",
        "Speak quietly, silence phones, and step aside for worshippers and ceremonies.",
        "Remove shoes or hats where signage asks, and check before photographing interiors.",
      ],
      whatToBring: ["Easy-to-remove shoes", "Modest layer or scarf", "Small cash for donations or entry"],
      pairingTip: "Follow with a relaxed café stop or nearby walking lane once morning crowds pick up.",
    };
  }

  if (isCastleOrPalace) {
    return {
      suggestedDuration: "1.5–2.5 hrs",
      bestSlot: "Morning",
      bestTimeToVisit: "Go right after opening to beat tour groups and enjoy clear views across the grounds.",
      entryNote: "Entry tickets are usually required for keep interiors and exhibitions — check the official website.",
      rulesAndEtiquette: [
        "Expect uneven stone paths or steep wooden stairs inside historic keeps.",
        "Large backpacks often need to go in lockers before entering interiors.",
        "Do not lean on historic railings, touch murals, or use flash photography.",
      ],
      whatToBring: ["Grip-friendly walking shoes", "Water bottle", "Light backpack or crossbody bag"],
      pairingTip: "Pair with a shaded park, garden, or museum nearby to balance outdoor walking.",
    };
  }

  if (isMuseum) {
    return {
      suggestedDuration: "1.5–2 hrs",
      bestSlot: "Mid-morning or afternoon",
      bestTimeToVisit: "Great midday or rainy-day anchor. Double-check opening days — many museums close one weekday (often Monday).",
      entryNote: "Timed entry or advance tickets can save waiting on weekends; check the official site.",
      rulesAndEtiquette: [
        "Turn off camera flash and check whether photography is restricted in special galleries.",
        "Keep voices low and leave bulky bags or umbrellas at the cloakroom/lockers.",
        "Food and drinks are normally not allowed inside exhibition rooms.",
      ],
      whatToBring: ["Headphones for audio guides", "Compact bag", "Light jacket (galleries run cool)"],
      pairingTip: "Combine with a nearby café or neighborhood walk right after to rest your eyes.",
    };
  }

  if (isTheatre) {
    return {
      suggestedDuration: "1.5–3 hrs",
      bestSlot: "Evening",
      bestTimeToVisit: "Plan arrival 20–30 minutes ahead of showtime, or visit the foyer/architecture during daylight hours.",
      entryNote: "Public spaces may be open free; performances require advance tickets.",
      rulesAndEtiquette: [
        "Silence all devices completely and avoid screen glare once lights dim.",
        "Recording and photography are usually prohibited during live performances.",
        "Check dress notes and late-seating rules before you depart.",
      ],
      whatToBring: ["Ticket confirmation (digital or printed)", "Light layer for auditorium AC"],
      pairingTip: "Book dinner nearby at least 90 minutes before curtain call so the evening feels unhurried.",
    };
  }

  if (isMarketOrFood) {
    return {
      suggestedDuration: "60–90 min",
      bestSlot: "Late morning or early evening",
      bestTimeToVisit: "Visit just before peak meal rush (11:30 AM or 5:30 PM) for fresher choices and easier seating.",
      entryNote: "Costs vary by vendor; popular dishes can sell out later in the day.",
      rulesAndEtiquette: [
        "Keep small cash handy alongside cards for independent stalls and bakeries.",
        "Eat in designated areas or beside the stall rather than blocking narrow walkways.",
        "Ask quickly before taking close-up photos of vendors or cooking stations.",
      ],
      whatToBring: ["Small bills / coins", "Tissues or pocket sanitizer", "Reusable tote for snacks"],
      pairingTip: "Great break stop right between two major sightseeing anchors.",
    };
  }

  if (isViewpoint) {
    return {
      suggestedDuration: "30–60 min",
      bestSlot: "Late afternoon",
      bestTimeToVisit: "Arrive 45–60 minutes before sunset to catch both daylight landmarks and evening city lights.",
      entryNote: "Check visibility and weather before heading up; outdoor viewpoints can feel breezy.",
      rulesAndEtiquette: [
        "Keep tripods and bulky gear compact if crowds build near railings.",
        "Follow marked viewing edges and stay clear of stairwell landings.",
      ],
      whatToBring: ["Light wind layer", "Phone/camera with enough battery"],
      pairingTip: "Pairs naturally with dinner nearby right after blue hour.",
    };
  }

  if (isNature) {
    return {
      suggestedDuration: "1–2 hrs",
      bestSlot: "Morning or late afternoon",
      bestTimeToVisit: "Cooler hours bring softer light, birdsong, and far more comfortable walking temperatures.",
      entryNote: "Many public parks are free; specialty botanical gardens sometimes charge a modest entry fee.",
      rulesAndEtiquette: [
        "Stay on marked paths and protect gardens, moss, and wildlife habitats.",
        "Carry out all litter and avoid loud speakers.",
        "Respect closing gates — landscaped gardens often shut before dusk.",
      ],
      whatToBring: ["Comfortable walking shoes", "Water bottle", "Sun protection or compact umbrella"],
      pairingTip: "Start early here while energy is high, then transition to indoor culture stops midday.",
    };
  }

  if (isFamily) {
    return {
      suggestedDuration: "2.5–4 hrs",
      bestSlot: "Morning",
      bestTimeToVisit: "Arrive right at opening for cooler walkways, active displays, and shorter entry queues.",
      entryNote: "Advance tickets often offer smoother entry on weekends and holidays.",
      rulesAndEtiquette: [
        "Check stroller, locker, and re-entry policies before you arrive.",
        "Keep food away from open wildlife exhibits and follow staff guidance.",
        "Set a quick meeting landmark if splitting up inside large grounds.",
      ],
      whatToBring: ["Refillable water bottles", "Snacks", "Sunscreen / hats", "Comfortable shoes"],
      pairingTip: "Leave the rest of the afternoon flexible so nobody feels rushed.",
    };
  }

  return {
    suggestedDuration: "60–90 min",
    bestSlot: "Morning or afternoon",
    bestTimeToVisit: "Mid-morning or late afternoon usually balances softer daylight with lighter foot traffic.",
    entryNote: "Verify opening days and any entry fees on the official site before heading out.",
    rulesAndEtiquette: [
      "Respect posted photography, queue, and access signage on site.",
      "Keep walkways clear when pausing for photos.",
    ],
    whatToBring: ["Comfortable walking shoes", "Water bottle"],
    pairingTip: "Easy to link with nearby cafés or sights in the same neighborhood.",
  };
}
