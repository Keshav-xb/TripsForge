/** Client trip state with browser-local draft restore; cloud sync remains a separate saved-trip feature. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { buildTrip, defaultPlan, type ForgedTrip, type PlanInputs } from "@/lib/tripData";
import { readTripDraft, writeTripDraft } from "@/lib/tripDraftStorage";
import type { TransportLeg } from "@/lib/transportLegs";

type TripContextValue = {
  plan: PlanInputs;
  trip: ForgedTrip;
  isGenerating: boolean;
  forgeTrip: (nextPlan: PlanInputs, transportLegs?: TransportLeg[]) => void;
  finishGeneration: () => void;
  updateTrip: (nextTrip: ForgedTrip) => void;
};

const TripContext = createContext<TripContextValue | undefined>(undefined);

export function TripProvider({ children }: { children: ReactNode }) {
  // Read once per provider mount so a refresh restores the last browser-local draft.
  const [initialDraft] = useState(() => readTripDraft());
  const [plan, setPlan] = useState(() => initialDraft?.plan ?? defaultPlan);
  const [trip, setTrip] = useState(() => initialDraft?.trip ?? buildTrip(defaultPlan));
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    // This is local recovery only. It does not sync across devices or imply a booking.
    writeTripDraft(plan, trip);
  }, [plan, trip]);

  const forgeTrip = useCallback((nextPlan: PlanInputs, transportLegs: TransportLeg[] = []) => {
    setPlan(nextPlan);
    setTrip({ ...buildTrip(nextPlan), transportLegs });
    setIsGenerating(true);
  }, []);
  const finishGeneration = useCallback(() => setIsGenerating(false), []);
  const updateTrip = useCallback((nextTrip: ForgedTrip) => {
    setTrip(nextTrip);
    setPlan(nextTrip.plan);
  }, []);
  const value = useMemo(() => ({
    plan,
    trip,
    isGenerating,
    forgeTrip,
    finishGeneration,
    updateTrip,
  }), [finishGeneration, forgeTrip, isGenerating, plan, trip, updateTrip]);
  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrip() {
  const context = useContext(TripContext);
  if (!context) throw new Error("useTrip must be used inside TripProvider");
  return context;
}
