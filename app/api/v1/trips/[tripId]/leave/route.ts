import { apiError, dbError, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/trip";

/** Leave the trip now. The last Admin is refused (last_admin). */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/leave">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success)
    return apiError(404, "not_found", "Trip not found.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const { error } = await supabase.rpc("leave_trip", { p_trip_id: tripId });
  if (error) return dbError(error);
  return new Response(null, { status: 204 });
}
