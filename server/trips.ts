import { io } from "next/cache";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/trip";

export type Trip = {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  base_currency: string;
  status: "active" | "closed";
};

export type TripAccess = {
  trip: Trip;
  userId: string;
  isAdmin: boolean;
  isActiveMember: boolean;
  /** Active member of an open trip: may change expenses, itinerary and members. */
  canChange: boolean;
};

const TRIP_COLUMNS =
  "id, name, origin, destination, start_date, end_date, base_currency, status";

/** Trips the user is or was a member of (RLS-scoped), newest first. */
export async function listTrips(): Promise<Trip[]> {
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .select(TRIP_COLUMNS)
    .order("start_date", { ascending: false });
  if (error) throw new Error("Could not load trips");
  return data as Trip[];
}

/**
 * One trip plus the caller's role, or null if it does not exist or the caller has no access.
 * RLS returns no row for non-members, so tampered IDs look exactly like missing trips.
 */
export const getTripAccess = cache(
  async (tripId: string): Promise<TripAccess | null> => {
    await io();
    if (!uuidSchema.safeParse(tripId).success) return null;
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getClaims();
    const userId = auth?.claims.sub;
    if (!userId) return null;

    const [{ data: trip, error }, { data: mine }] = await Promise.all([
      supabase
        .from("trips")
        .select(TRIP_COLUMNS)
        .eq("id", tripId)
        .maybeSingle(),
      supabase
        .from("trip_memberships")
        .select("role")
        .eq("trip_id", tripId)
        .eq("user_id", userId)
        .is("left_at", null)
        .maybeSingle(),
    ]);
    if (error) throw new Error("Could not load trip");
    if (!trip) return null;
    return {
      trip: trip as Trip,
      userId,
      isAdmin: mine?.role === "admin",
      isActiveMember: !!mine,
      canChange: !!mine && trip.status === "active",
    };
  },
);

export type MemberPeriod = {
  id: string;
  user_id: string;
  display_name: string;
  role: "admin" | "member";
  joined_at: string;
  left_at: string | null;
};

/** All membership periods of a trip with display names, active first then by join time. */
export async function listMemberPeriods(
  tripId: string,
): Promise<MemberPeriod[]> {
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trip_memberships")
    .select("id, user_id, role, joined_at, left_at, users(display_name)")
    .eq("trip_id", tripId)
    .order("joined_at", { ascending: true });
  if (error) throw new Error("Could not load members");
  type Row = Omit<MemberPeriod, "display_name"> & {
    users: { display_name: string } | null;
  };
  return (data as unknown as Row[])
    .map(({ users, ...p }) => ({
      ...p,
      display_name: users?.display_name ?? "Former traveller",
    }))
    .sort((a, b) => Number(a.left_at !== null) - Number(b.left_at !== null));
}
