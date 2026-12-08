import { apiError, dbError, signedInClient } from "@/lib/api";
import { inviteCodeSchema } from "@/lib/validation/trip";

/** Join (or rejoin) the trip behind an invite code. Safe to retry. */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/invitations/[code]/join">,
) {
  const { code } = await ctx.params;
  if (!inviteCodeSchema.safeParse(code).success) {
    return apiError(
      404,
      "invalid_invitation",
      "This invite link is invalid or has been replaced.",
    );
  }
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const { data, error } = await supabase.rpc("join_trip", { p_code: code });
  if (error) return dbError(error);
  return Response.json({ tripId: data });
}
