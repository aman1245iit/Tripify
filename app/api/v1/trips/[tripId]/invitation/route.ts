import { dbError, notFound, signedInClient } from "@/lib/api";
import { uuidSchema } from "@/lib/validation/trip";

/** Get (or create) the trip's active invite code. Admin only. */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/invitation">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success) return notFound("Trip not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const { data, error } = await supabase.rpc("get_or_create_invitation", {
    p_trip_id: tripId,
  });
  if (error) return dbError(error);
  return Response.json({ code: data });
}
