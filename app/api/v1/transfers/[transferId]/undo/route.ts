import { apiError, dbError, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/trip";

/** Undo a recorded payment. The person who recorded it or an Admin; the row stays visible. */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/transfers/[transferId]/undo">,
) {
  const { transferId } = await ctx.params;
  if (!uuidSchema.safeParse(transferId).success)
    return apiError(404, "not_found", "That item no longer exists.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");
  const { error } = await supabase.rpc("undo_transfer", {
    p_transfer_id: transferId,
  });
  if (error) return dbError(error);
  return new Response(null, { status: 204 });
}
