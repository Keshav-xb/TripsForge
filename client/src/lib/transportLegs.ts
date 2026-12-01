export type TransportMode = "unverified" | "flight" | "train" | "bus" | "car" | "ferry" | "other";

export type TransportLeg = {
  id: string;
  origin: string;
  destination: string;
  mode: TransportMode;
  travelDate: string;
  unitCost: number;
  enabled: boolean;
  priority?: number;
  selectedOption?: { key: string; label: string; provider?: string; details?: string[]; departureTime?: string; arrivalTime?: string; fareAmount?: number; fareCurrency?: string; priceLabel?: string; evidence?: string; addedAt: string };
  providerService?: { provider: string; label: string; departureTime?: string; arrivalTime?: string; serviceDate: string; transferStatus: "not_verified" };
};

let nextLegId = 1;

export function createEmptyTransportLeg(origin = "", destination = ""): TransportLeg {
  return {
    id: `transport-leg-${nextLegId++}`,
    origin,
    destination,
    mode: "unverified",
    travelDate: "",
    unitCost: 0,
    enabled: true,
  };
}

export function getTransportLegTotal(legs: TransportLeg[]): number {
  return Math.round(legs.reduce((total, leg) => {
    if (!leg.enabled || !Number.isFinite(leg.unitCost) || leg.unitCost <= 0) return total;
    return total + leg.unitCost;
  }, 0) * 100) / 100;
}

/** A segment counts as priced only when the traveller entered a positive cost. */
export function getTransportCostCoverage(legs: TransportLeg[]) {
  const enabled = legs.filter(leg => leg.enabled);
  const pricedSegments = enabled.filter(leg => Number.isFinite(leg.unitCost) && leg.unitCost > 0).length;
  return {
    enabledSegments: enabled.length,
    pricedSegments,
    unpricedSegments: enabled.length - pricedSegments,
  };
}

export function validateTransportLegs(legs: TransportLeg[]): string[] {
  return legs.filter(leg => leg.enabled).flatMap((leg, index) => {
    const errors: string[] = [];
    if (!leg.origin.trim()) errors.push(`Leg ${index + 1}: add an origin.`);
    if (!leg.destination.trim()) errors.push(`Leg ${index + 1}: add a destination.`);
    if (leg.origin.trim().toLocaleLowerCase() === leg.destination.trim().toLocaleLowerCase()) errors.push(`Leg ${index + 1}: origin and destination must differ.`);
    if (!Number.isFinite(leg.unitCost) || leg.unitCost < 0) errors.push(`Leg ${index + 1}: enter a valid non-negative cost.`);
    return errors;
  });
}

/** Select the date for route and gateway research from the first enabled dated segment. */
export function getTransportResearchDate(legs: Array<Pick<TransportLeg, "travelDate" | "enabled">>, fallbackDate: string): string {
  const selected = legs.find(leg => leg.enabled && leg.travelDate.trim())?.travelDate.trim();
  return selected || fallbackDate;
}


export type SelectedTransportInput = {
  key: string;
  mode: Exclude<TransportMode, "unverified">;
  origin: string;
  destination: string;
  travelDate: string;
  label: string;
  provider?: string;
  details?: string[];
  departureTime?: string;
  arrivalTime?: string;
  fareAmount?: number;
  fareCurrency?: string;
  priceLabel?: string;
  evidence?: string;
};

export function createSelectedTransportLeg(input: SelectedTransportInput, priority: number): TransportLeg {
  const leg = createEmptyTransportLeg(input.origin, input.destination);
  const fare = typeof input.fareAmount === "number" && Number.isFinite(input.fareAmount) && input.fareAmount >= 0 ? input.fareAmount : 0;
  return {
    ...leg,
    mode: input.mode,
    travelDate: input.travelDate,
    unitCost: fare,
    priority,
    selectedOption: {
      key: input.key,
      label: input.label,
      provider: input.provider,
      details: input.details?.filter(Boolean).slice(0, 12),
      departureTime: input.departureTime,
      arrivalTime: input.arrivalTime,
      fareAmount: fare > 0 ? fare : undefined,
      fareCurrency: input.fareCurrency,
      priceLabel: input.priceLabel,
      evidence: input.evidence,
      addedAt: new Date().toISOString(),
    },
  };
}

export function prioritizeTransportLegs(legs: TransportLeg[]): TransportLeg[] {
  return legs.map((leg, index) => ({ ...leg, priority: index + 1 }));
}
