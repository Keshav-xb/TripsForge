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
  source?: string;
  sourceUrl?: string;
};

const categoryMap: Record<string, Interest | "Local pick"> = {
  attraction: "Culture", culture: "Culture", nature: "Nature",
  food: "Food", family: "Family", heritage: "History", adventure: "Adventure",
};
const normalize = (value: string) =>
  value.normalize("NFKC").toLocaleLowerCase().replace(/[-_.,â€™']+/g, " ").split(" ").filter(Boolean).join(" ");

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
  if (interests.inclu¶»§q«^