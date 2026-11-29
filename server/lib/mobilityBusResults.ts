export type MobilityBusOffer = {
  route: string;
  headsign: string;
  departureTime: string;
  arrivalTime: string;
  intermediateStops: number;
  fromStop: string;
  toStop: string;
  feedId: string;
  fromStopId: string;
  toStopId: string;
  serviceDate: string;
  fromTimezone?: string;
  toTimezone?: string;
};

export type MobilityBusFeedResult = {
  status: "offers_found";
  provider: string;
  retrievedAt: string;
  feed: string;
  state: string;
  offers: MobilityBusOffer[];
  disclaimer: string;
  sourceLicence: string;
};

/** Merge scheduled trips from every feed inspected for a route. */
export function combineMobilityBusFeedResults(results: MobilityBusFeedResult[]): MobilityBusFeedResult | null {
  if (!results.length) return null;
  const uniqueOffers = new Map<string, MobilityBusOffer>();
  for (const result of results) {
    for (const offer of result.offers) {
      const key = [
        offer.feedId, offer.route, offer.departureTime, offer.arrivalTime,
        offer.fromStopId, offer.toStopId, offer.serviceDate,
      ].join("|");
      if (!uniqueOffers.has(key)) uniqueOffers.set(key, offer);
    }
  }
  if (!uniqueOffers.size) return null;
  const feeds = Array.from(new Set(results.map(result => result.feed).filter(Boolean)));
  const states = Array.from(new Set(results.map(result => result.state).filter(Boolean)));
  const licences = Array.from(new Set(results.map(result => result.sourceLicence).filter(Boolean)));
  const retrievedAt = results.map(result => result.retrievedAt).filter(value => Number.isFinite(Date.parse(value))).sort().at(-1) ?? new Date().toISOString();
  return {
    status: "offers_found",
    provider: "Mobility Database India GTFS",
    retrievedAt,
    feed: feeds.join(" + "),
    state: states.join(" + "),
    offers: Array.from(uniqueOffers.values()).sort((a, b) => a.departureTime.localeCompare(b.departureTime)).slice(0, 30),
    disclaimer: results[0].disclaimer,
    sourceLicence: licences.join(" | ") || "Feed licence not supplied; verify commercial-use rights before launch.",
  };
}
