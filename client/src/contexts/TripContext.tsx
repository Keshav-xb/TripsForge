/** Browser-local itinerary draft and a separate transport journey workspace. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { buildTrip, blankPlan, type ForgedTrip, type PlanInputs } from "@/lib/tripData";
import { readTripDraft, writeTripDraft } from "@/lib/tripDraftStorage";
import { createSelectedTransportLeg, prioritizeTransportLegs, type SelectedTransportInput, type TransportLeg } from "@/lib/transportLegs";
import { journeyRouteKey, readTransportJourneys, writeTransportJourneys, type TransportJourney } from "@/lib/transportJourneyStorage";

type TripContextValue = {
  plan: PlanInputs;
  trip: ForgedTrip;
  isGenerating: boolean;
  transportJourney: TransportJourney | null;
  forgeTrip: (nextPlan: PlanInputs, transportLegs?: TransportLeg[]) => void;
  finishGeneration: () => void;
  updateTrip: (nextTrip: ForgedTrip) => void;
  selectTransportJourney: (origin: string, destination: string, travelDate: string, explicitJourney?: boolean) => void;
  addTransportOption: (input: SelectedTransportInput) => void;
  removeTransportOption: (id: string) => void;
  moveTransportOption: (id: string, direction: -1 | 1) => void;
  updateTransportDate: (id: string, travelDate: string) => void;
};

const TripContext = createContext<TripContextValue | undefined>(undefined);

export function TripProvider({ children }: { children: ReactNode }) {
  const [initialDraft] = useState(() => readTripDraft());
  const [plan, setPlan] = useState(() => initialDraft?.plan ?? blankPlan);
  const [trip, setTrip] = useState(() => initialDraft?.trip ?? buildTrip(blankPlan));
  const [isGenerating, setIsGenerating] = useState(false);
  const [transportJourneys, setTransportJourneys] = useState(() => readTransportJourneys());
  const [activeTransportJourneyId, setActiveTransportJourneyId] = useState<string | null>(() => {
    const saved = readTransportJourneys();
    return saved.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.id ?? null;
  });
  const transportJourney = transportJourneys.find(journey => journey.id === activeTransportJourneyId) ?? null;

  useEffect(() => { writeTripDraft(plan, trip); }, [plan, trip]);
  useEffect(() => { writeTransportJourneys(transportJourneys); }, [transportJourneys]);

  const forgeTrip = useCallback((nextPlan: PlanInputs, transportLegs: TransportLeg[] = []) => {
    setPlan(nextPlan);
    setTrip(current => {
      const selected = (current.transportLegs ?? []).filter(leg => leg.selectedOption);
      const incomingKeys = new Set(transportLegs.map(leg => leg.selectedOption?.key).filter(Boolean));
      const preserved = selected.filter(leg => !incomingKeys.has(leg.selectedOption?.key));
      const draftTrip = buildTrip(nextPlan);
      // A newly forged trip is a research shell, not a fabricated itinerary.
      // Real activities are inserted only after destination-place research returns.
      return {
        ...draftTrip,
        days: [],
        budget: { transportation: 0, hotels: 0, food: 0, activities: 0, miscellaneous: 0, total: 0 },
        totalDistance: 0,
        travelTime: "Not researched",
        score: 0,
        transportLegs: prioritizeTransportLegs([...transportLegs, ...preserved]),
      };
    });
    setIsGenerating(true);
  }, []);
  const finishGeneration = useCallback(() => setIsGenerating(false), []);
  const updateTrip = useCallback((nextTrip: ForgedTrip) => {
    setTrip(nextTrip);
    setPlan(nextTrip.plan);
  }, []);

  const selectTransportJourney = useCallback((origin: string, destination: string, travelDate: string, explicitJourney = false) => {
    const cleanOrigin = origin.trim();
    const cleanDestination = destination.trim();
    if (!cleanOrigin || !cleanDestination) return;
    if (!explicitJourney && activeTransportJourneyId && transportJourneys.some(journey => journey.id === activeTransportJourneyId)) return;
    const routeKey = journeyRouteKey(cleanOrigin, cleanDestination, travelDate);
    const existing = transportJourneys.find(journey => journeyRouteKey(journey.origin, journey.destination, journey.travelDate) === routeKey);
    if (existing) {
      setActiveTransportJourneyId(existing.id);
      return;
    }
    const now = new Date().toISOString();
    const journey: TransportJourney = {
      id: `transport-journey-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      origin: cleanOrigin,
      destination: cleanDestination,
      travelDate,
      transportLegs: [],
      createdAt: now,
      updatedAt: now,
    };
    setActiveTransportJourneyId(journey.id);
    setTransportJourneys(current => [...current, journey].slice(-50));
  }, [activeTransportJourneyId, transportJourneys]);

  const updateActiveJourney = useCallback((updater: (journey: TransportJourney) => TransportJourney) => {
    setTransportJourneys(current => {
      let activeId = activeTransportJourneyId;
      if (!activeId) return current;
      return current.map(journey => journey.id === activeId ? { ...updater(journey), updatedAt: new Date().toISOString() } : journey);
    });
  }, [activeTransportJourneyId]);

  const addTransportOption = useCallback((input: SelectedTransportInput) => {
    let activeId = activeTransportJourneyId;
    let activeJourney = transportJourneys.find(journey => journey.id === activeId);
    if (activeJourney?.transportLegs.some(leg => leg.selectedOption?.key === input.key)) return;

    const normalizePlace = (value: string) => value.split(",")[0].trim().toLocaleLowerCase().replace(/[.,]/g, "");
    const existingLegs = activeJourney?.transportLegs ?? [];
    const first = existingLegs[0];
    const last = existingLegs[existingLegs.length - 1];
    const connectsForward = Boolean(last && normalizePlace(input.origin) === normalizePlace(last.destination));
    const connectsBackward = Boolean(first && normalizePlace(input.destination) === normalizePlace(first.origin));
    const isSameSegment = existingLegs.some(leg => normalizePlace(leg.origin) === normalizePlace(input.origin) && normalizePlace(leg.destination) === normalizePlace(input.destination));
    const parentEndpoints = activeJourney ? [normalizePlace(activeJourney.origin), normalizePlace(activeJourney.destination)] : [];
    const inputTouchesParentRoute = [normalizePlace(input.origin), normalizePlace(input.destination)].some(place => parentEndpoints.includes(place));
    const routeMismatch = existingLegs.length > 0
      ? !connectsForward && !connectsBackward && !isSameSegment
      : Boolean(activeJourney && !inputTouchesParentRoute);
    if (routeMismatch) {
      const route = activeJourney ? activeJourney.origin + " → " + activeJourney.destination : "your current transport journey";
      const startSeparate = typeof window !== "undefined" && window.confirm("This segment (" + input.origin + " → " + input.destination + ") does not match or connect to " + route + ". Start a separate transport journey for this segment?");
      if (!startSeparate) return;
      activeId = null;
      activeJourney = undefined;
    }

    if (!activeId || !activeJourney) {
      const now = new Date().toISOString();
      const journey: TransportJourney = {
        id: `transport-journey-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        origin: input.origin,
        destination: input.destination,
        travelDate: input.travelDate,
        transportLegs: [createSelectedTransportLeg(input, 1)],
        createdAt: now,
        updatedAt: now,
      };
      setActiveTransportJourneyId(journey.id);
      setTransportJourneys(current => [...current, journey].slice(-50));
      return;
    }

    setTransportJourneys(current => current.map(journey => {
      if (journey.id !== activeId) return journey;
      const legs = journey.transportLegs ?? [];
      if (legs.some(leg => leg.selectedOption?.key === input.key)) return journey;
      const shouldExtendForward = connectsForward && last && normalizePlace(journey.destination) === normalizePlace(last.destination);
      const shouldExtendBackward = connectsBackward && first && normalizePlace(journey.origin) === normalizePlace(first.origin);
      return {
        ...journey,
        origin: shouldExtendBackward ? input.origin : journey.origin || input.origin,
        destination: shouldExtendForward ? input.destination : journey.destination || input.destination,
        travelDate: journey.travelDate || input.travelDate,
        transportLegs: [...legs, createSelectedTransportLeg(input, legs.length + 1)],
        updatedAt: new Date().toISOString(),
      };
    }));
  }, [activeTransportJourneyId, transportJourneys]);

  const removeTransportOption = useCallback((id: string) => {
    updateActiveJourney(journey => ({ ...journey, transportLegs: prioritizeTransportLegs(journey.transportLegs.filter(leg => leg.id !== id)) }));
  }, [updateActiveJourney]);
  const moveTransportOption = useCallback((id: string, direction: -1 | 1) => {
    updateActiveJourney(journey => {
      const legs = prioritizeTransportLegs(journey.transportLegs);
      const index = legs.findIndex(leg => leg.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= legs.length) return journey;
      [legs[index], legs[target]] = [legs[target], legs[index]];
      return { ...journey, transportLegs: prioritizeTransportLegs(legs) };
    });
  }, [updateActiveJourney]);
  const updateTransportDate = useCallback((id: string, travelDate: string) => {
    updateActiveJourney(journey => ({ ...journey, transportLegs: journey.transportLegs.map(leg => leg.id === id ? { ...leg, travelDate } : leg) }));
  }, [updateActiveJourney]);

  const value = useMemo(() => ({
    plan, trip, isGenerating, transportJourney, forgeTrip, finishGeneration, updateTrip,
    selectTransportJourney, addTransportOption, removeTransportOption, moveTransportOption, updateTransportDate,
  }), [plan, trip, isGenerating, transportJourney, forgeTrip, finishGeneration, updateTrip, selectTransportJourney, addTransportOption, removeTransportOption, moveTransportOption, updateTransportDate]);
  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrip() {
  const context = useContext(TripContext);
  if (!context) throw new Error("useTrip must be used inside TripProvider");
  return context;
}
