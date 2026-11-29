import type { RouteResearchResult, TransportResearchMode } from "./routeResearch";

type TrainAvailabilityEvidence = {
  status: "offers_found" | "no_service_found" | "provider_not_configured" | "lookup_unavailable";
  provider: string;
  trains: Array<{ trainNumber: string; trainName: string; departureTime?: string; arrivalTime?: string; durationMinutes?: number }>;
  disclaimer?: string;
  message?: string;
};

type ModeProviderEvidence = {
  status: "offers_found" | "no_service_found" | "provider_not_configured" | "lookup_unavailable";
  provider: string;
  count?: number;
  message?: string;
};

export type IntelligenceFinding = {
  mode: TransportResearchMode;
  level: "positive" | "partial" | "unknown" | "road_estimate";
  headline: string;
  details: string[];
  verifiedService: false;
};

export type TravelIntelligenceReport = {
  engine: "TripsForge Evidence Engine";
  generatedAt: string;
  journey: { origin: string; destination: string; travelDate: string };
  summary: string;
  findings: IntelligenceFinding[];
  missingEvidence: string[];
  recommendedNextSteps: string[];
  confidence: "limited" | "moderate";
  safetyRules: string[];
};

const modeLabels: Record<TransportResearchMode, string> = {
  flight: "Flight",
  train: "Train",
  bus: "Bus",
  car: "Car",
  ferry: "Ferry",
};

/**
 * Converts provider observations into a conservative, traveller-facing assessment.
 * It deliberately does not infer scheduled service, fares, availability or booking.
 */
export function buildTravelIntelligence(
  research: RouteResearchResult & { trainAvailability?: TrainAvailabilityEvidence; providerEvidence?: Partial<Record<"flight" | "bus", ModeProviderEvidence>> },
  generatedAt = new Date().toISOString(),
): TravelIntelligenceReport {
  const providerEvidence = research.providerEvidence ?? {};
  const findings: IntelligenceFinding[] = research.modes
    // Provider-backed flight and bus results supersede map-only observations.
    // Train has its own date-specific timetable provider.
    .filter(item => item.mode !== "train" && !providerEvidence[item.mode as "flight" | "bus"])
    .map(item => {
      if (item.mode === "car") {
        if (item.status === "road_route_found") {
          return {
            mode: item.mode,
            level: "road_estimate" as const,
            headline: "A road-network route was returned",
            details: [item.evidence, "This is a routing estimate, not live traffic, road-condition or road-open information."],
            verifiedService: false as const,
          };
        }
        return {
          mode: item.mode,
          level: "unknown" as const,
          headline: "Road route not confirmed",
          details: [item.evidence],
          verifiedService: false as const,
        };
      }

      if (item.status === "infrastructure_at_both_ends") {
        return {
          mode: item.mode,
          level: "positive" as const,
          headline: `${modeLabels[item.mode]} infrastructure is mapped near both endpoints`,
          details: [item.evidence, "This does not establish a direct or scheduled service between the two places."],
          verifiedService: false as const,
        };
      }
      if (item.status === "infrastructure_partial") {
        return {
          mode: item.mode,
          level: "partial" as const,
          headline: `${modeLabels[item.mode]} infrastructure was found near only one endpoint`,
          details: [item.evidence, "The other endpoint may have infrastructure outside the search area or absent from the map data."],
          verifiedService: false as const,
        };
      }
      if (item.status === "no_infrastructure_found") {
        return {
          mode: item.mode,
          level: "unknown" as const,
          headline: "No matching mapped infrastructure was found",
          details: [item.evidence, "This is not evidence that the transport service does not exist."],
          verifiedService: false as const,
        };
      }
      return {
        mode: item.mode,
        level: "unknown" as const,
        headline: `${modeLabels[item.mode]} infrastructure research could not be completed`,
        details: ["The map-data provider did not return usable infrastructure evidence. This is not a transport-service availability result."],
        verifiedService: false as const,
      };
    });

  for (const mode of ["flight", "bus"] as const) {
    const evidence = providerEvidence[mode];
    if (!evidence) continue;
    const count = Number.isFinite(evidence.count) && evidence.count! >= 0 ? Math.floor(evidence.count!) : undefined;
    const label = modeLabels[mode].toLowerCase();
    if (evidence.status === "offers_found") {
      findings.push({
        mode, level: "positive",
        headline: count !== undefined ? count + " " + label + " option" + (count === 1 ? "" : "s") + " returned for the selected date" : modeLabels[mode] + " provider returned options for the selected date",
        details: ["Results were returned by " + evidence.provider + " for " + research.travelDate + ".", evidence.message ?? "Provider results are not a booking or real-time availability guarantee."],
        verifiedService: false,
      });
    } else if (evidence.status === "no_service_found") {
      findings.push({
        mode, level: "unknown",
        headline: "No " + label + " options returned for the selected date",
        details: ["The " + evidence.provider + " search returned no matching options. This is limited to that provider and search criteria.", evidence.message ?? "This does not prove that no service exists."],
        verifiedService: false,
      });
    } else {
      findings.push({
        mode, level: "unknown",
        headline: evidence.status === "provider_not_configured" ? modeLabels[mode] + " search is not configured" : modeLabels[mode] + " provider lookup could not be completed",
        details: [evidence.message ?? evidence.provider + " did not return usable " + label + " evidence.", "Provider failure is not evidence that the service is unavailable."],
        verifiedService: false,
      });
    }
  }

  const train = research.trainAvailability;
  if (train?.status === "offers_found") {
    findings.push({
      mode: "train",
      level: "positive",
      headline: `${train.trains.length} train option${train.trains.length === 1 ? "" : "s"} returned for the selected date`,
      details: [
        `Timetable options were returned by ${train.provider} for ${research.travelDate}.`,
        train.disclaimer ?? "Read-only timetable data. Confirm current timings and seat availability with the railway.",
      ],
      verifiedService: false,
    });
  } else if (train?.status === "no_service_found") {
    findings.push({
      mode: "train",
      level: "unknown",
      headline: "No train options were returned for the selected date",
      details: [`The ${train.provider} timetable search returned no matching trains. This result is limited to that provider's coverage.`],
      verifiedService: false,
    });
  } else {
    findings.push({
      mode: "train",
      level: "unknown",
      headline: "Train timetable lookup unavailable",
      details: [train?.message ?? "Train timetable provider did not return a result. Map infrastructure research is not used as a substitute."],
      verifiedService: false,
    });
  }

  const hasMapEvidence = research.infrastructure.some(item => item.checked);
  const hasRoadEvidence = research.road?.status === "route_found";
  const trainFound = train?.status === "offers_found";
  const providerOptionsFound = Object.values(providerEvidence).some(item => item?.status === "offers_found");
  const missingEvidence = [
    "Final operator confirmation, current fares and availability for selected services.",
    "Transfer requirements, terminal changes and connection feasibility across modes.",
    ...(!hasRoadEvidence ? ["A confirmed road-network route and current road conditions."] : []),
    ...(!hasMapEvidence ? ["Reliable mapped transport-infrastructure observations for the endpoints."] : []),
    ...(["flight", "bus"] as const).filter(mode => providerEvidence[mode]?.status !== "offers_found").map(mode => "Date-specific " + modeLabels[mode].toLowerCase() + " service and availability were not confirmed by a provider."),
    ...(train?.status !== "offers_found" ? ["Date-specific train timetable evidence was not confirmed by a provider."] : []),
  ];

  const positive = findings.filter(item => item.level === "positive").map(item => modeLabels[item.mode].toLowerCase());
  const summary = [
    "Research for " + research.origin + " to " + research.destination + " on " + research.travelDate + " is complete at the evidence level only.",
    positive.length ? "Evidence was returned for: " + positive.join(", ") + "." : "No positive transport evidence was returned.",
    hasRoadEvidence ? "A road-network estimate is available." : "A usable road-network estimate is not available.",
    providerOptionsFound || trainFound ? "Provider-returned options still require final operator confirmation and are not a booking guarantee." : "No date-specific scheduled service was confirmed by the connected timetable providers.",
  ].join(" ");

  return {
    engine: "TripsForge Evidence Engine",
    generatedAt,
    journey: { origin: research.origin, destination: research.destination, travelDate: research.travelDate },
    summary,
    findings,
    missingEvidence,
    recommendedNextSteps: [
      "Confirm departure times, final fares and service availability with the operating provider.",
      "Check access to each airport, station or terminal and validate transfer time before combining modes.",
      "Add only quoted or provider-confirmed fares to the trip budget.",
    ],
    confidence: hasMapEvidence || hasRoadEvidence || trainFound || providerOptionsFound ? "moderate" : "limited",
    safetyRules: [
      "Mapped infrastructure is not proof of a scheduled route.",
      "A road-network estimate is not a live traffic or road-open check.",
      "Unknown or missing provider data must never be presented as service unavailability.",
      "Never generate a fare, schedule, seat count or booking confirmation without a supporting source.",
    ],
  };
}
