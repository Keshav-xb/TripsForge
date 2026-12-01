import { getTransportCostCoverage, validateTransportLegs, type TransportLeg } from "./transportLegs";

export type TransportPlanReadiness = {
  enabledSegments: number;
  providerSegments: number;
  manualSegments: number;
  unverifiedTransfers: number;
  unpricedSegments: number;
  issues: string[];
  status: "not_started" | "needs_review" | "ready_with_notes";
};

/** Check itinerary continuity and evidence without treating manual legs as provider-verified. */
export function getTransportPlanReadiness(legs: TransportLeg[]): TransportPlanReadiness {
  const enabled = legs.filter(leg => leg.enabled);
  const providerSegments = enabled.filter(leg => Boolean(leg.providerService)).length;
  const unverifiedTransfers = enabled.filter(leg => leg.providerService?.transferStatus === "not_verified").length;
  const manualSegments = enabled.length - providerSegments;
  const costCoverage = getTransportCostCoverage(legs);
  const issues: string[] = [];

  if (enabled.length === 0) {
    issues.push("No transport segments have been added.");
  } else {
    issues.push(...validateTransportLegs(legs));
    const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    for (let index = 1; index < enabled.length; index += 1) {
      const previous = enabled[index - 1];
      const current = enabled[index];
      if (normalize(previous.destination) && normalize(current.origin) && normalize(previous.destination) !== normalize(current.origin)) {
        issues.push("Connection " + index + ": " + previous.destination + " does not match the next segment origin " + current.origin + ".");
      }
    }
    if (enabled.some(leg => leg.mode === "unverified")) issues.push("Choose a transport mode for every enabled segment.");
    if (unverifiedTransfers > 0) issues.push(unverifiedTransfers + " provider segment" + (unverifiedTransfers === 1 ? " has" : "s have") + " an unverified station/stop transfer.");
    if (costCoverage.unpricedSegments > 0) issues.push(costCoverage.unpricedSegments + " enabled segment" + (costCoverage.unpricedSegments === 1 ? " has" : "s have") + " no entered fare or cost.");
  }

  const status = enabled.length === 0 ? "not_started" : issues.length > 0 ? "needs_review" : "ready_with_notes";
  return { enabledSegments: enabled.length, providerSegments, manualSegments, unverifiedTransfers, unpricedSegments: costCoverage.unpricedSegments, issues, status };
}
