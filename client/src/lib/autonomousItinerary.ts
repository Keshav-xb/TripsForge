import type { Activity, ForgedTrip, Interest } from "./tripData";

export type ResearchPlace = {
  id: string;
  name: string;
  category: string;
  kind?: string;
  address?: string;
  description?: string;
  location: { lat: number; lng: number };
  image?: string;
  website?: string;
  openingHours?: string;
  wikipediaUrl?: string;
  wikidata?: string;
  source?: string;
  sourceUrl?: string;
};

const categoryMap: Record<string, Interest | "Local pick"> = {
  attraction: "Culture", culture: "Culture", nature: "Nature",
  food: "Food", family: "Family", heritage: "History", adventure: "Adventure",
};
const normalize = (value: string) =>
  value.normalize("NFKC").toLocaleLowerCase().replace(/[-_.,’']+/g, " ").split(" ").filter(Boolean).join(" ");

export function hasUsefulDescription(value: string | undefined) {
  const text = value?.trim() ?? "";
  return text.length >= 45 && text.replaceAll(String.fromCharCode(10), " ").replaceAll(String.fromCharCode(13), " ").split(" ").filter(Boolean).length >= 7 &&
    !/^(park|museum|temple|church|monument|garden|attraction|landmark)[.!]?$/i.test(text);
}

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const value = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function relevance(place: ResearchPlace, interests: Interest[]) {
  const category = categoryMap[place.category] ?? "Local pick";
  let score = place.description ? 3 : 0;
  if (place.image) score += 2;
  if (place.wikipediaUrl) score += 2;
  if (place.openingHours) score += 1;
  if (place.website) score += 1;
  if (interests.includes(category as Interest)) score += 5;
  if (["museum", "attraction", "viewpoint", "historic", "park", "gallery", "aquarium", "zoo"].includes(place.kind ?? "")) score += 2;
  if (category === "Food" && !interests.includes("Food")) score -= 1;
  return score;
}


function routeOrder(places: ResearchPlace[], origin: { lat: number; lng: number }) {
  const remaining = [...places];
  const ordered: ResearchPlace[] = [];
  let current = origin;
  while (remaining.length) {
    let bestIndex = 0;
    let bestCost = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i++) {
      const cost = distanceKm(current, remaining[i].location);
      if (cost < bestCost) { bestCost = cost; bestIndex = i; }
    }
    const [next] = remaining.splice(bestIndex, 1);
    ordered.push(next);
    current = next.location;
  }
  return ordered;
}

const dayTokens = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
type OpeningWindow = { start: number; end: number };

function parseOpeningHoursForDay(raw: string | undefined, date: Date): OpeningWindow[] | null {
  if (!raw?.trim()) return null;
  const text = raw.trim();
  if (text === "24/7") return [{ start: 0, end: 1440 }];
  const day = (date.getUTCDay() + 6) % 7;
  const windows: OpeningWindow[] = [];
  let matchedRule = false;
  let hasExplicitDayRule = false;
  for (const rule of text.split(";").map(item => item.trim()).filter(Boolean)) {
    const match = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)(?:,(?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?))*)\s+(.+)$/);
    let applies = true;
    let schedule = rule;
    if (match) {
      hasExplicitDayRule = true;
      schedule = match[2];
      const selectedDays = new Set<number>();
      for (const part of match[1].split(",")) {
        const [from, to] = part.split("-");
        const a = dayTokens.indexOf(from);
        const b = dayTokens.indexOf(to ?? from);
        if (a < 0 || b < 0) continue;
        for (let cursor = a, count = 0; count < 7; cursor = (cursor + 1) % 7, count++) {
          selectedDays.add(cursor);
          if (cursor === b) break;
        }
      }
      applies = selectedDays.has(day);
    } else if (/^(PH|SH)\b/.test(rule)) {
      continue;
    }
    if (!applies) continue;
    matchedRule = true;
    if (/^(off|closed)$/i.test(schedule)) continue;
    for (const interval of schedule.split(",").map(item => item.trim())) {
      const times = interval.match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/);
      if (!times) continue;
      const start = Number(times[1]) * 60 + Number(times[2]);
      let end = Number(times[3]) * 60 + Number(times[4]);
      if (start < 0 || start >= 1440 || end < 0 || end > 1440) continue;
      if (end <= start) end = 1440;
      if (end > start) windows.push({ start, end });
    }
  }
  if (!matchedRule) return hasExplicitDayRule ? [] : null;
  return windows.sort((a, b) => a.start - b.start);
}

function nextOpeningTime(windows: OpeningWindow[] | null, earliest: number, visitMinutes: number) {
  if (windows === null) return earliest;
  for (const window of windows) {
    const candidate = Math.max(earliest, window.start);
    if (candidate + visitMinutes <= window.end) return candidate;
  }
  return null;
}

function minutesToTime(minutes: number) {
  const safe = Math.max(0, Math.min(1439, minutes));
  return String(Math.floor(safe / 60)).padStart(2, "0") + ":" + String(safe % 60).padStart(2, "0");
}

function dayDate(startDate: string, offset: number) {
  const date = new Date(startDate + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
}

function clusterPlacesByDay(places: ResearchPlace[], dayCount: number, origin: { lat: number; lng: number }) {
  if (dayCount <= 1) return [routeOrder(places, origin)];
  if (places.length <= dayCount) {
    const groups = Array.from({ length: dayCount }, () => [] as ResearchPlace[]);
    routeOrder(places, origin).forEach((place, index) => groups[Math.floor(index * dayCount / places.length)].push(place));
    return groups;
  }
  const centers: Array<{ lat: number; lng: number }> = [];
  const first = places.reduce((best, place) =>
    distanceKm(place.location, origin) < distanceKm(best.location, origin) ? place : best, places[0]);
  centers.push({ ...first.location });
  while (centers.length < Math.min(dayCount, places.length)) {
    const next = places.reduce((best, place) => {
      const spread = Math.min(...centers.map(center => distanceKm(place.location, center)));
      const bestSpread = Math.min(...centers.map(center => distanceKm(best.location, center)));
      return spread > bestSpread ? place : best;
    }, places[0]);
    centers.push({ ...next.location });
  }
  const groups = Array.from({ length: dayCount }, () => [] as ResearchPlace[]);
  for (let iteration = 0; iteration < 8; iteration++) {
    groups.forEach(group => group.splice(0, group.length));
    for (const place of places) {
      let closest = 0;
      let best = Number.POSITIVE_INFINITY;
      centers.forEach((center, index) => {
        const distance = distanceKm(place.location, center);
        if (distance < best) { best = distance; closest = index; }
      });
      groups[closest].push(place);
    }
    groups.forEach((group, index) => {
      if (!group.length) return;
      centers[index] = {
        lat: group.reduce((sum, place) => sum + place.location.lat, 0) / group.length,
        lng: group.reduce((sum, place) => sum + place.location.lng, 0) / group.length,
      };
    });
  }
  // K-means can collapse nearby seeds into fewer occupied clusters. Rebalance
  // empty days by moving the least central stop from the largest group.
  for (let emptyIndex = 0; emptyIndex < dayCount; emptyIndex++) {
    if (groups[emptyIndex].length) continue;
    const sourceIndex = groups.reduce((best, group, index) =>
      group.length > groups[best].length ? index : best, 0);
    if (groups[sourceIndex].length <= 1) continue;
    const sourceCenter = centers[sourceIndex] ?? origin;
    let farthestIndex = 0;
    let farthestDistance = -1;
    groups[sourceIndex].forEach((place, index) => {
      const distance = distanceKm(place.location, sourceCenter);
      if (distance > farthestDistance) {
        farthestDistance = distance;
        farthestIndex = index;
      }
    });
    const [moved] = groups[sourceIndex].splice(farthestIndex, 1);
    groups[emptyIndex].push(moved);
    centers[emptyIndex] = { ...moved.location };
  }
  return groups.map((group, index) => routeOrder(group, centers[index] ?? origin));
}

function estimateTransfer(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const km = distanceKm(from, to);
  const minutes = km <= 1.2 ? Math.max(8, Math.ceil(km / 4.5 * 60)) : Math.ceil(km / 18 * 60 + 8);
  return { km, minutes };
}

function timeToMinutes(value: string | undefined) {
  const match = value?.match(/^(\d{1,2}):(\d{2})$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 9 * 60;
}

function durationToMinutes(value: string | undefined) {
  if (!value) return 90;
  const hours = value.match(/(\d+(?:\.\d+)?)\s*(?:hr|hour)/i);
  if (hours) return Math.round(Number(hours[1]) * 60);
  const minutes = value.match(/(\d+)\s*min/i);
  return minutes ? Number(minutes[1]) : 90;
}

function visitDuration(place: ResearchPlace) {
  if (place.category === "food") return 60;
  if (/museum|gallery|theme_park|zoo|aquarium/.test(place.kind ?? "")) return 120;
  if (/park|nature_reserve|garden/.test(place.kind ?? "")) return 90;
  return 90;
}

/**
 * Existing stops may not be stored in chronological order after manual edits.
 * Base new research scheduling on the latest occupied time, not the final array
 * item, and carry forward the last located stop for transfer estimates.
 */
function existingScheduleState(activities: Activity[]) {
  let latestEnd = 9 * 60;
  let lastLocated: Activity | undefined;
  const chronological = [...activities].sort(
    (a, b) => timeToMinutes(a.time) - timeToMinutes(b.time),
  );
  for (const activity of chronological) {
    const end = timeToMinutes(activity.time) + durationToMinutes(activity.duration);
    latestEnd = Math.max(latestEnd, end);
    if (activity.location) lastLocated = activity;
  }
  return {
    cursor: latestEnd,
    previous: lastLocated?.location,
  };
}


export type RoutedLegEstimate = {
  distanceKm: number;
  durationMinutes: number;
  duration: string;
};

/**
 * Prevents an itinerary stop from starting before the previous visit plus the
 * routed travel time. Only moves stops later; it never invents a route or
 * changes visit durations/opening-hours data.
 */
export function scheduleActivitiesWithRouteLegs(
  activities: Activity[],
  legs: RoutedLegEstimate[],
  routedStopIds?: string[],
): Activity[] {
  if (activities.length < 2 || !legs.length) return activities;
  const routedIndexes = new Map<string, number>();
  const routeIds = routedStopIds ?? activities
    .filter(activity => Boolean(activity.location))
    .slice(0, legs.length + 1)
    .map(activity => activity.id);
  routeIds.slice(0, legs.length + 1).forEach((id, index) => routedIndexes.set(id, index));
  if (routedIndexes.size < 2) return activities;
  let previousEnd: number | null = null;
  let previousRouteIndex: number | null = null;
  let changed = false;
  const scheduled = activities.map(activity => {
    const routeStopIndex = routedIndexes.get(activity.id);
    const originalStart = timeToMinutes(activity.time);
    let start = originalStart;
    let travelMinutes = 0;
    if (previousEnd !== null && routeStopIndex !== undefined && previousRouteIndex !== null && routeStopIndex > previousRouteIndex) {
      const leg = legs[routeStopIndex - 1];
      if (leg && Number.isFinite(leg.durationMinutes) && leg.durationMinutes >= 0) {
        travelMinutes = Math.ceil(leg.durationMinutes);
        start = Math.max(start, previousEnd + travelMinutes);
      }
    }
    const moved = start > originalStart;
    if (moved) changed = true;
    const next = moved
      ? {
          ...activity,
          time: minutesToTime(start),
          travelTime: travelMinutes > 0
            ? `~${travelMinutes} min routed travel`
            : activity.travelTime,
        }
      : activity;
    previousEnd = start + durationToMinutes(activity.duration);
    if (routeStopIndex !== undefined) previousRouteIndex = routeStopIndex;
    return next;
  });
  return changed ? scheduled : activities;
}

export type PlaceDayAssignment = { day: number; placeIds: string[] };

export function getSchedulableResearchPlaces(
  trip: ForgedTrip,
  rawPlaces: ResearchPlace[],
): ResearchPlace[] {
  const seen = new Set(trip.days.flatMap(day => day.activities.map(activity => normalize(activity.title))));
  return rawPlaces.filter(place => {
    const key = normalize(place.name);
    const excludedKind = /^(hotel|hostel|guest_house|motel|apartment|camp_site|chalet|alpine_hut|information|fitness_centre|sports_centre|pitch)$/i.test(place.kind ?? "");
    const genericName = /^(park|museum|temple|church|monument|garden|attraction|landmark|viewpoint|restaurant|cafe)$/i.test(place.name.trim());
    const unnamedMemorial = place.kind === "memorial" && !/memorial|monument|statue|sculpture/i.test(place.name);
    if (!key || excludedKind || genericName || unnamedMemorial || place.category === "lodging" ||
      !hasUsefulDescription(place.description) ||
      (place.category === "food" && !trip.plan.interests.includes("Food")) ||
      seen.has(key) || !Number.isFinite(place.location.lat) || !Number.isFinite(place.location.lng)) return false;
    seen.add(key);
    return true;
  });
}

export function curateResearchPlaces(
  trip: ForgedTrip,
  rawPlaces: ResearchPlace[],
  dayAssignments: PlaceDayAssignment[] = [],
): ForgedTrip {
  if (!trip.days.length || !rawPlaces.length) return trip;
  const existing = trip.days.flatMap(day => day.activities);
  const unique = getSchedulableResearchPlaces(trip, rawPlaces);
  const scored = unique.map(place => ({ place, score: relevance(place, trip.plan.interests) }))
    .sort((a, b) => b.score - a.score).map(item => item.place);
  const dayCount = trip.days.length;
  const targetPerDay = trip.plan.travelStyle === "Relaxed" ? 3 : trip.plan.travelStyle === "Packed" ? 5 : 4;
  const capacity = Math.max(0, dayCount * targetPerDay - existing.length);
  const byId = new Map(scored.map(place => [place.id, place]));
  const aiSelected: ResearchPlace[] = [];
  const aiSelectedIds = new Set<string>();
  for (const assignment of dayAssignments) {
    for (const id of assignment.placeIds) {
      const place = byId.get(id);
      if (!place || aiSelectedIds.has(id)) continue;
      aiSelectedIds.add(id);
      aiSelected.push(place);
    }
  }
  const selected = [
    ...aiSelected,
    ...scored.filter(place => !aiSelectedIds.has(place.id)),
  ].slice(0, capacity);
  if (!selected.length) return trip;
  let dayGroups = clusterPlacesByDay(selected, dayCount, trip.destination.location);
  if (aiSelected.length) {
    const assignedGroups = Array.from({ length: dayCount }, () => [] as ResearchPlace[]);
    const selectedIds = new Set(selected.map(place => place.id));
    const assigned = new Set<string>();
    for (const assignment of dayAssignments) {
      const dayIndex = assignment.day - 1;
      if (dayIndex < 0 || dayIndex >= dayCount) continue;
      for (const id of assignment.placeIds) {
        const place = byId.get(id);
        if (!place || !selectedIds.has(id) || assigned.has(id) ||
          assignedGroups[dayIndex].length >= targetPerDay) continue;
        assigned.add(id);
        assignedGroups[dayIndex].push(place);
      }
    }
    const remaining = selected.filter(place => !assigned.has(place.id));
    const fallbackGroups = clusterPlacesByDay(remaining, dayCount, trip.destination.location);
    dayGroups = assignedGroups.map((group, index) => [...group, ...(fallbackGroups[index] ?? [])]);
  }
  const plannedGroups = dayGroups.map(group => [...group]);
  for (let dayIndex = 0; dayIndex < plannedGroups.length; dayIndex++) {
    const keep: ResearchPlace[] = [];
    for (const place of plannedGroups[dayIndex]) {
      const duration = visitDuration(place);
      const windows = parseOpeningHoursForDay(place.openingHours, dayDate(trip.plan.startDate, dayIndex));
      const cannotVisitThatDay = windows !== null && nextOpeningTime(windows, 9 * 60, duration) === null;
      if (!cannotVisitThatDay) {
        keep.push(place);
        continue;
      }
      const alternatives = plannedGroups.map((_, index) => index)
        .filter(index => index !== dayIndex)
        .filter(index => {
          const alternative = parseOpeningHoursForDay(place.openingHours, dayDate(trip.plan.startDate, index));
          return alternative === null || nextOpeningTime(alternative, 9 * 60, duration) !== null;
        })
        .sort((a, b) =>
          Math.abs(a - dayIndex) - Math.abs(b - dayIndex) ||
          plannedGroups[a].length - plannedGroups[b].length
        );
      const target = alternatives[0];
      if (target === undefined) continue;
      plannedGroups[target].push(place);
    }
    plannedGroups[dayIndex] = keep;
  }
  dayGroups = plannedGroups;
  const days = trip.days.map(day => ({ ...day, activities: [...day.activities] }));
  const nextDays = days.map((day, dayIndex) => {
    const ordered = dayGroups[dayIndex] ?? [];
    const existingState = existingScheduleState(day.activities);
    let cursor = existingState.cursor;
    let previous = existingState.previous ?? trip.destination.location;
    let lunchAdded = day.activities.some(activity => activity.kind === "meal_break");
    const additions: Activity[] = [];
    for (const place of ordered) {
      let transfer = estimateTransfer(previous, place.location);
      let earliest = cursor + transfer.minutes;
      const duration = visitDuration(place);
      const hasFoodStop = ordered.some(candidate => candidate.category === "food");
      if (!lunchAdded && !hasFoodStop && additions.length > 0 &&
        cursor < 14 * 60 && earliest >= 11 * 60 && earliest <= 15 * 60) {
        const breakStart = Math.max(cursor, 12 * 60);
        additions.push({
          id: "meal-break-" + dayIndex,
          time: minutesToTime(breakStart),
          title: "Lunch break",
          description: "Take a 45-minute pause near your current area. Choose a restaurant that suits your preferences and budget. No venue or booking is assumed.",
          category: "Food",
          cost: 0,
          duration: "45 min",
          distance: "At your own pace",
          marker: day.activities.length + additions.length + 1,
          kind: "meal_break",
          source: "TripsForge planner",
        });
        cursor = breakStart + 45;
        lunchAdded = true;
        transfer = estimateTransfer(previous, place.location);
        earliest = cursor + transfer.minutes;
      }
      const windows = parseOpeningHoursForDay(place.openingHours, dayDate(trip.plan.startDate, dayIndex));
      let start = nextOpeningTime(windows, earliest, duration);
      if (start !== null && !lunchAdded && !hasFoodStop && additions.length > 0 &&
        cursor < 14 * 60 && start >= 12 * 60 && start <= 15 * 60) {
        const breakStart = Math.max(cursor, 12 * 60);
        additions.push({
          id: "meal-break-" + dayIndex,
          time: minutesToTime(breakStart),
          title: "Lunch break",
          description: "Take a 45-minute pause near your current area. Choose a restaurant that suits your preferences and budget. No venue or booking is assumed.",
          category: "Food",
          cost: 0,
          duration: "45 min",
          distance: "At your own pace",
          marker: day.activities.length + additions.length + 1,
          kind: "meal_break",
          source: "TripsForge planner",
        });
        cursor = breakStart + 45;
        lunchAdded = true;
        earliest = cursor + transfer.minutes;
        start = nextOpeningTime(windows, earliest, duration);
      }
      if (start === null || start + duration > 21 * 60) continue;
      const category = categoryMap[place.category] ?? "Local pick";
      additions.push({
        id: "research-" + place.id,
        time: minutesToTime(start),
        title: place.name,
        description: hasUsefulDescription(place.description)
          ? place.description!.trim()
          : "A mapped local place in " + trip.destination.name + ". Check the official listing for current visitor information before you go.",
        category, cost: 0, duration: duration + " min",
        distance: "~" + transfer.km.toFixed(1) + " km",
        travelTime: "~" + transfer.minutes + " min transfer estimate",
        marker: day.activities.length + additions.length + 1,
        location: place.location, image: place.image || undefined,
        address: place.address || undefined, kind: place.kind,
        openingHours: place.openingHours || undefined, website: place.website || undefined,
        source: place.source || "OpenStreetMap", sourceUrl: place.sourceUrl,
        wikipediaUrl: place.wikipediaUrl,
      });
      cursor = start + duration;
      previous = place.location;

    }
    return { ...day, activities: [...day.activities, ...additions] };
  });
  return { ...trip, days: nextDays };
}

export type BuildDayOptions = {
  /** Override starting hour in 24h local time (e.g., 15 for post-long-haul Day 1 arrival). */
  startHour?: number;
  /** Cap total stops added for lighter arrival days. */
  maxStops?: number;
  /** Prefer tight geographic clustering around a seed landmark to prevent cross-borough zig-zags. */
  clusterByNeighborhood?: boolean;
  /** Concise subtitle note describing arrival context (e.g. timezone shift). */
  arrivalNote?: string;
};

/**
 * Builds a single requested day using real nearby places ordered to minimize
 * backtracking. Prefers places with rich descriptions/photos, and falls back
 * to real named landmarks with valid coordinates so a day is never left empty
 * merely because a place lacks a long blurb.
 */
export function buildSingleDayPlan(
  trip: ForgedTrip,
  dayIndex: number,
  rawPlaces: ResearchPlace[],
  options?: BuildDayOptions,
): ForgedTrip {
  const targetDay = trip.days[dayIndex];
  if (!targetDay || !rawPlaces.length) return trip;

  const existingTitles = new Set(
    trip.days.flatMap(day => day.activities.map(activity => normalize(activity.title))),
  );

  const candidates = rawPlaces.filter(place => {
    const key = normalize(place.name);
    const excludedKind = /^(hotel|hostel|guest_house|motel|apartment|camp_site|chalet|alpine_hut|information|fitness_centre|sports_centre|pitch)$/i.test(place.kind ?? "");
    const genericName = /^(park|museum|temple|church|monument|garden|attraction|landmark|viewpoint|restaurant|cafe)$/i.test(place.name.trim());
    const unnamedMemorial = place.kind === "memorial" && !/memorial|monument|statue|sculpture/i.test(place.name);
    if (
      !key ||
      excludedKind ||
      genericName ||
      unnamedMemorial ||
      place.category === "lodging" ||
      existingTitles.has(key) ||
      !Number.isFinite(place.location.lat) ||
      !Number.isFinite(place.location.lng)
    ) {
      return false;
    }
    existingTitles.add(key);
    return true;
  });

  if (!candidates.length) return trip;

  const cityTitle = trip.destination.name.split(",")[0]?.trim() || trip.destination.name;
  const baseTarget = trip.plan.travelStyle === "Relaxed" ? 3 : trip.plan.travelStyle === "Packed" ? 5 : 4;
  const targetCount = options?.maxStops ? Math.min(baseTarget, options.maxStops) : baseTarget;
  const scoredCandidates = candidates
    .map(place => ({
      place,
      score:
        relevance(place, trip.plan.interests) +
        (hasUsefulDescription(place.description) ? 3 : 0),
    }))
    .sort((a, b) => b.score - a.score);

  let ranked: ResearchPlace[];
  if (options?.clusterByNeighborhood && scoredCandidates.length > 1) {
    // Pick the top anchor venue, then prefer nearby venues so a single day
    // stays within one coherent neighborhood/borough instead of zig-zagging.
    const anchor = scoredCandidates[0].place;
    const rest = scoredCandidates
      .slice(1)
      .map(entry => ({
        place: entry.place,
        clusterScore: entry.score - Math.min(12, distanceKm(anchor.location, entry.place.location) * 1.4),
      }))
      .sort((a, b) => b.clusterScore - a.clusterScore)
      .slice(0, Math.max(0, targetCount - 1))
      .map(entry => entry.place);
    ranked = [anchor, ...rest];
  } else {
    ranked = scoredCandidates.slice(0, targetCount).map(entry => entry.place);
  }

  const ordered = routeOrder(ranked, trip.destination.location);
  const existingState = existingScheduleState(targetDay.activities);
  const requestedStartMinutes =
    typeof options?.startHour === "number" && Number.isFinite(options.startHour)
      ? Math.max(6 * 60, Math.min(19 * 60, Math.round(options.startHour * 60)))
      : 9 * 60;
  let cursor = targetDay.activities.length > 0 ? existingState.cursor : requestedStartMinutes;
  let previous = existingState.previous ?? trip.destination.location;
  let lunchAdded = targetDay.activities.some(activity => activity.kind === "meal_break") || cursor >= 14 * 60;
  const hasFoodStop = ordered.some(place => place.category === "food");
  const additions: Activity[] = [];

  for (const place of ordered) {
    let transfer = estimateTransfer(previous, place.location);
    let earliest = cursor + (additions.length === 0 && targetDay.activities.length === 0 ? 0 : transfer.minutes);
    const duration = visitDuration(place);
    if (!lunchAdded && !hasFoodStop && additions.length > 0 && cursor < 14 * 60 && earliest >= 11 * 60 + 30 && earliest <= 15 * 60) {
      const breakStart = Math.max(cursor, 12 * 60 + 15);
      additions.push({
        id: `meal-break-${dayIndex}`,
        time: minutesToTime(breakStart),
        title: "Lunch break",
        description: `Take a 45-minute break nearby to eat at your own pace in ${cityTitle}.`,
        category: "Food",
        cost: 0,
        duration: "45 min",
        distance: "Nearby",
        marker: targetDay.activities.length + additions.length + 1,
        kind: "meal_break",
      });
      cursor = breakStart + 45;
      lunchAdded = true;
      transfer = estimateTransfer(previous, place.location);
      earliest = cursor + transfer.minutes;
    }

    const windows = parseOpeningHoursForDay(place.openingHours, dayDate(trip.plan.startDate, dayIndex));
    const start = nextOpeningTime(windows, earliest, duration) ?? earliest;
    if (start + duration > 21 * 60 + 30) continue;

    const category = categoryMap[place.category] ?? "Local pick";
    const kindLabel = (place.kind ?? place.category).replaceAll("_", " ");
    const cleanDescription = hasUsefulDescription(place.description)
      ? place.description!.trim()
      : place.address
        ? `${kindLabel.charAt(0).toUpperCase() + kindLabel.slice(1)} located at ${place.address}.`
        : `${kindLabel.charAt(0).toUpperCase() + kindLabel.slice(1)} in ${cityTitle}. Check local hours before heading out.`;

    additions.push({
      id: `research-${place.id}`,
      time: minutesToTime(start),
      title: place.name,
      description: cleanDescription,
      category,
      cost: 0,
      duration: `${duration} min`,
      distance: additions.length === 0 && targetDay.activities.length === 0 ? "First stop" : `~${transfer.km.toFixed(1)} km`,
      travelTime: additions.length === 0 && targetDay.activities.length === 0 ? undefined : transfer.km <= 1.2 ? `~${transfer.minutes} min walk` : `~${transfer.minutes} min transit / drive`,
      marker: targetDay.activities.length + additions.length + 1,
      location: place.location,
      image: place.image || undefined,
      address: place.address || undefined,
      kind: place.kind,
      openingHours: place.openingHours || undefined,
      website: place.website || undefined,
      sourceUrl: place.sourceUrl,
      wikipediaUrl: place.wikipediaUrl,
    });

    cursor = start + duration;
    previous = place.location;
  }

  if (!additions.length) return trip;

  const totalStops = targetDay.activities.length + additions.length;
  const nextDays = trip.days.map((day, idx) =>
    idx === dayIndex
      ? {
          ...day,
          title: day.title && !/^Day \d+$/i.test(day.title.trim()) ? day.title : `${cityTitle} — Day ${day.day}`,
          subtitle: options?.arrivalNote
            ? `${options.arrivalNote} · ${totalStops} light ${totalStops === 1 ? "stop" : "stops"}`
            : `${totalStops} stops clustered in one area`,
          activities: [...day.activities, ...additions],
        }
      : day,
  );

  return { ...trip, days: nextDays };
}

