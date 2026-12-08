import {
  dbError,
  invalid,
  noContent,
  notFound,
  readJson,
  signedInClient,
} from "@/lib/api";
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
    return notFound("Membership not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const parsed = membershipTimesSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(firstIssue(parsed.error));

  const { error } = await supabase.rpc("edit_membership_times", {
    p_membership_id: membershipId,
    p_joined_at: parsed.data.joined_at,
    p_left_at: parsed.data.left_at,
  });
  return error ? dbError(error) : noContent();
}
