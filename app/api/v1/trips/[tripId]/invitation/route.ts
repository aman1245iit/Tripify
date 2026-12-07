import { apiError, dbError, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/trip";

/** Get (or create) the trip's active invite code. Admin only. */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/invitation">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success)
    return apiError(404, "not_found", "Trip not found.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const { data, error } = await supabase.rpc("get_or_create_invitation", {
    p_trip_id: tripId,
  });
  if (error) return dbError(error);
  return Response.json({ code: data });
}
