/** Client trip state with browser-local draft restore; cloud sync remains a separate saved-trip feature. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { buildTrip, defaultPlan, type ForgedTrip, type PlanInputs } from "@/lib/tripData";
import { readTripDraft, writeTripDraft } from "@/lib/tripDraftStorage";
import { createSelectedTransportLeg, prioritizeTransportLegs, type SelectedTransportInput, type TransportLeg } from "@/lib/transportLegs";

type TripContextValue = {
  plan: PlanInputs;
  trip: ForgedTrip;
  isGenerating: boolean;
  forgeTrip: (nextPlan: PlanInputs, transportLegs?: TransportLeg[]) => void;
  finishGeneration: () => void;
  updateTrip: (nextTrip: ForgedTrip) => void;
  addTransportOption: (input: SelectedTransportInput) => void;
  removeTransportOption: (id: string) => void;
  moveTransportOption: (id: string, direction: -1 | 1) => void;
  updateTransportDate: (id: string, travelDate: string) => void;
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
    setTrip(current => {
      const selected = (current.transportLegs ?? []).filter(leg => leg.selectedOption);
      const incomingKeys = new Set(transportLegs.map(leg => leg.selectedOption?.key).filter(Boolean));
      const preserved = selected.filter(leg => !incomingKeys.has(leg.selectedOption?.key));
      return { ...buildTrip(nextPlan), transportLegs: prioritizeTransportLegs([...transportLegs, ...preserved]) };
    });
    setIsGenerating(true);
  }, []);
  const finishGeneration = useCallback(() => setIsGenerating(false), []);
  const updateTrip = useCallback((nextTrip: ForgedTrip) => {
    setTrip(nextTrip);
    setPlan(nextTrip.plan);
  }, []);
  const addTransportOption = useCallback((input: SelectedTransportInput) => {
    setTrip(current => {
      const legs = current.transportLegs ?? [];
      if (legs.some(leg => leg.selectedOption?.key === input.key)) return current;
      const next = createSelectedTransportLeg(input, legs.length + 1);
      return { ...current, transportLegs: [...legs, next] };
    });
  }, []);
  const removeTransportOption = useCallback((id: string) => {
    setTrip(current => ({ ...current, transportLegs: prioritizeTransportLegs((current.transportLegs ?? []).filter(leg => leg.id !== id)) }));
  }, []);
  const moveTransportOption = useCallback((id: string, direction: -1 | 1) => {
    setTrip(current => {
      const legs = prioritizeTransportLegs(current.transportLegs ?? []);
      const index = legs.findIndex(leg => leg.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= legs.length) return current;
      [legs[index], legs[target]] = [legs[target], legs[index]];
      return { ...current, transportLegs: prioritizeTransportLegs(legs) };
    });
  }, []);
  const updateTransportDate = useCallback((id: string, travelDate: string) => {
    setTrip(current => ({ ...current, transportLegs: (current.transportLegs ?? []).map(leg => leg.id === id ? { ...leg, travelDate } : leg) }));
  }, []);
  const value = useMemo(() => ({
    plan,
    trip,
    isGenerating,
    forgeTrip,
    finishGeneration,
    updateTrip,
    addTransportOption,
    removeTransportOption,
    moveTransportOption,
    updateTransportDate,
  }), [finishGeneration, forgeTrip, isGenerating, plan, trip, updateTrip, addTransportOption, removeTransportOption, moveTransportOption, updateTransportDate]);
  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrip() {
  const context = useContext(TripContext);
  if (!context) throw new Error("useTrip must be used inside TripProvider");
  return context;
}
