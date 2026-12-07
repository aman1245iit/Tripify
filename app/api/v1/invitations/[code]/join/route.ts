import { apiError, dbError, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const { data, error } = await supabase.rpc("join_trip", { p_code: code });
  if (error) return dbError(error);
  return Response.json({ tripId: data });
}
