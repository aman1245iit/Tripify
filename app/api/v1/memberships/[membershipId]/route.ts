import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import {
  firstIssue,
  membershipTimesSchema,
  uuidSchema,
} from "@/lib/validation/trip";

/** Admin correction of a membership period's join/leave times (audited in the database). */
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/v1/memberships/[membershipId]">,
) {
  const { membershipId } = await ctx.params;
  if (!uuidSchema.safeParse(membershipId).success)
    return apiError(404, "not_found", "Membership not found.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const parsed = membershipTimesSchema.safeParse(await readJson(request));
  if (!parsed.success)
    return apiError(422, "validation_failed", firstIssue(parsed.error));

  const { error } = await supabase.rpc("edit_membership_times", {
    p_membership_id: membershipId,
    p_joined_at: parsed.data.joined_at,
    p_left_at: parsed.data.left_at,
  });
  if (error) return dbError(error);
  return new Response(null, { status: 204 });
}
