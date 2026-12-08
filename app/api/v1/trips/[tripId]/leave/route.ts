import { dbError, noContent, notFound, signedInClient } from "@/lib/api";
import { uuidSchema } from "@/lib/validation/trip";

/** Leave the trip now. The last Admin is refused (last_admin). */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/leave">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success) return notFound("Trip not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const { error } = await supabase.rpc("leave_trip", { p_trip_id: tripId });
  return error ? dbError(error) : noContent();
}
