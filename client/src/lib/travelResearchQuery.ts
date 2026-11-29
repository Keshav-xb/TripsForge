export type TravelResearchFocus = "route" | "essentials" | "highlights" | "custom";

type TravelResearchContext = {
  origin: string;
  destination: string;
  travelDate: string;
  focus: TravelResearchFocus;
  customQuestion?: string;
};

export function buildTravelResearchQuery(context: TravelResearchContext): string {
  const origin = context.origin.trim() || "your starting point";
  const destination = context.destination.trim() || "your destination";
  const date = context.travelDate.trim();
  const route = `Trip from ${origin} to ${destination}${date ? ` on ${date}` : ""}`;

  const focusPrompt: Record<TravelResearchFocus, string> = {
    route: "Give route-specific practical context, likely stopover areas, arrival logistics, seasonal conditions and relevant travel advisories. Do not invent transport schedules, fares or availability.",
    essentials: "Give destination travel essentials: official entry or permit rules if applicable, local getting-around advice, seasonal preparation and relevant safety or travel advisories. Prioritize official sources.",
    highlights: "Recommend worthwhile destination highlights and experiences, grouped by area where possible, with realistic visit-duration guidance. Mention opening hours only when a source provides them.",
    custom: context.customQuestion?.trim() || "Give the most useful practical travel-planning advice for this trip.",
  };

  return `${route}. ${focusPrompt[context.focus]}`.replace(/\\s+/g, " ").slice(0, 400);
}
