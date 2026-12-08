import { dbError, notFound, signedInClient } from "@/lib/api";
import { uuidSchema } from "@/lib/validation/trip";

/** Revoke the current invite code and issue a new one. Admin only. */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/invitation/regenerate">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success) return notFound("Trip not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const { data, error } = await supabase.rpc("regenerate_invitation", {
    p_trip_id: tripId,
  });
  if (error) return dbError(error);
  return Response.json({ code: data });
}
