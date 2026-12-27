import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export type TripSquadWaitlistInput = {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  travellers: number;
  email?: string;
  userId?: string | null;
};

/**
 * Records an early-demand signal for Verified Trip Squads.
 * Fails cleanly if the optional migration has not been applied yet,
 * so the main planning flow is never blocked.
 */
export async function submitTripSquadWaitlist(
  input: TripSquadWaitlistInput,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const cleanOrigin = input.origin.trim().slice(0, 160);
  const cleanDestination = input.destination.trim().slice(0, 160);
  if (cleanOrigin.length < 2 || cleanDestination.length < 2) {
    return { ok: false, message: "Select both departure city and destination first." };
  }
  const cleanEmail = input.email?.trim().slice(0, 200) || null;
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, message: "Enter a valid email address, or leave it blank." };
  }
  if (!isSupabaseConfigured) {
    return { ok: false, message: "Waitlist saving is not configured in this environment." };
  }

  const { error } = await supabase.from("trip_squad_waitlist").insert({
    user_id: input.userId ?? null,
    origin: cleanOrigin,
    destination: cleanDestination,
    start_date: input.startDate,
    end_date: input.endDate >= input.startDate ? input.endDate : input.startDate,
    travellers: Math.min(30, Math.max(1, Math.round(input.travellers))),
    email: cleanEmail,
  });

  if (error) {
    if (/relation.*trip_squad_waitlist.*does not exist/i.test(error.message)) {
      return {
        ok: false,
        message: "Waitlist storage is almost ready — apply migration 015 in Supabase to enable submissions.",
      };
    }
    return {
      ok: false,
      message: "Could not save waitlist interest right now. You can still continue planning.",
    };
  }
  return { ok: true };
}
