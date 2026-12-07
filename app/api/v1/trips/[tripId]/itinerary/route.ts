import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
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
  if (!uuidSchema.safeParse(tripId).success)
    return apiError(404, "not_found", "Trip not found.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const parsed = itineraryChangeSchema.safeParse(await readJson(request));
  if (!parsed.success)
    return apiError(422, "validation_failed", firstIssue(parsed.error));
  const c = parsed.data;

  const { data, error } =
    c.op === "add"
      ? await supabase.rpc("add_stop", {
          p_trip_id: tripId,
          p_version: c.version,
          p_position: c.position,
          p_stop: c.stop,
        })
      : c.op === "update"
        ? await supabase.rpc("update_stop", {
            p_stop_id: c.stop_id,
            p_version: c.version,
            p_stop: c.stop,
          })
        : c.op === "remove"
          ? await supabase.rpc("remove_stop", {
              p_stop_id: c.stop_id,
              p_version: c.version,
            })
          : c.op === "move"
            ? await supabase.rpc("move_stop", {
                p_stop_id: c.stop_id,
                p_version: c.version,
                p_position: c.position,
              })
            : await supabase.rpc("update_segment", {
                p_segment_id: c.segment_id,
                p_version: c.version,
                p_mode: c.mode,
                p_notes: c.notes,
              });
  if (error) return dbError(error);
  return Response.json({ version: data });
}
