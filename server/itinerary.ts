import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { TravelMode } from "@/lib/validation/itinerary";

export type Stop = {
  id: string;
  position: number;
  name: string;
  arrival_at: string | null;
  departure_at: string | null;
  notes: string | null;
};
export type Segment = {
  id: string;
  from_stop_id: string;
  mode: TravelMode | null;
  notes: string | null;
};
export type Itinerary = {
  version: number;
  stops: Stop[];
  legAfter: Record<string, Segment>;
};

/** Stops in order, the leg leaving each stop, and the route version for edits (RLS: members). */
export async function getItinerary(tripId: string): Promise<Itinerary> {
  await io();
  const supabase = await createClient();
  const [t, s, g] = await Promise.all([
    supabase.from("trips").select("route_version").eq("id", tripId).single(),
    supabase
      .from("route_stops")
      .select("id, position, name, arrival_at, departure_at, notes")
      .eq("trip_id", tripId)
      .order("position"),
    supabase
      .from("route_segments")
      .select("id, from_stop_id, mode, notes")
      .eq("trip_id", tripId),
  ]);
  if (t.error || s.error || g.error)
    throw new Error("Could not load itinerary");
  return {
    version: t.data.route_version,
    stops: s.data as Stop[],
    legAfter: Object.fromEntries(
      (g.data as Segment[]).map((x) => [x.from_stop_id, x]),
    ),
  };
}
