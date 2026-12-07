import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { createExpenseSchema } from "@/lib/validation/expense";
import { firstIssue, uuidSchema } from "@/lib/validation/trip";
import { prepareExpense } from "@/server/expenses";

/** Add an expense. Any active member; splits are recomputed here and re-checked in create_expense. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/expenses">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success)
    return apiError(404, "not_found", "Trip not found.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const parsed = createExpenseSchema.safeParse(await readJson(request));
  if (!parsed.success)
    return apiError(422, "validation_failed", firstIssue(parsed.error));
  const { request_id, ...input } = parsed.data;

  const prep = await prepareExpense(supabase, tripId, input);
  if (prep instanceof Response) return prep;

  const { data, error } = await supabase.rpc("create_expense", {
    p_trip_id: tripId,
    p_request_id: request_id,
    p_expense: prep.payload,
  });
  if (error) return dbError(error);
  return Response.json({ id: data }, { status: 201 });
}
