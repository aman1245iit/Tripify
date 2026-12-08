import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import {
  dbError,
  invalid,
  notFound,
  readJson,
  signedInClient,
} from "@/lib/api";
import { itineraryChangeSchema } from "@/lib/validation/itinerary";
import { firstIssue, uuidSchema } from "@/lib/validation/trip";

/**
 * Apply one itinerary change (add/update/remove/move a stop, or set a leg's transport).
 * Any active member (docs/DECISIONS.md "Route edits"); the database checks membership and
 * the route version, and returns the new version.
 */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/itinerary">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success) return notFound("Trip not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const parsed = itineraryChangeSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(firstIssue(parsed.error));

  const { data, error } = await applyChange(supabase, tripId, parsed.data);
  if (error) return dbError(error);
  return Response.json({ version: data });
}

/** One database function per kind of change; each checks the route version. */
function applyChange(
  supabase: SupabaseClient,
  tripId: string,
  c: z.output<typeof itineraryChangeSchema>,
) {
  switch (c.op) {
    case "add":
      return supabase.rpc("add_stop", {
        p_trip_id: tripId,
        p_version: c.version,
        p_position: c.position,
        p_stop: c.stop,
      });
    case "update":
      return supabase.rpc("update_stop", {
        p_stop_id: c.stop_id,
        p_version: c.version,
        p_stop: c.stop,
      });
    case "remove":
      return supabase.rpc("remove_stop", {
        p_stop_id: c.stop_id,
        p_version: c.version,
      });
    case "move":
      return supabase.rpc("move_stop", {
        p_stop_id: c.stop_id,
        p_version: c.version,
        p_position: c.position,
      });
    case "segment":
      return supabase.rpc("update_segment", {
        p_segment_id: c.segment_id,
        p_version: c.version,
        p_mode: c.mode,
        p_notes: c.notes,
      });
  }
}
