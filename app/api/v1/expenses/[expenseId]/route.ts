import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { updateExpenseSchema } from "@/lib/validation/expense";
import { firstIssue, uuidSchema } from "@/lib/validation/trip";
import { prepareExpense } from "@/server/expenses";

/** Edit an expense or mark it actual. Payer or Admin; stale versions get 409. */
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/v1/expenses/[expenseId]">,
) {
  const { expenseId } = await ctx.params;
  if (!uuidSchema.safeParse(expenseId).success)
    return apiError(404, "not_found", "That item no longer exists.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const parsed = updateExpenseSchema.safeParse(await readJson(request));
  if (!parsed.success)
    return apiError(422, "validation_failed", firstIssue(parsed.error));
  const { version, ...input } = parsed.data;

  const { data: row } = await supabase
    .from("expenses")
    .select("trip_id")
    .eq("id", expenseId)
    .maybeSingle();
  if (!row) return apiError(404, "not_found", "That item no longer exists.");
  const prep = await prepareExpense(supabase, row.trip_id, input);
  if (prep instanceof Response) return prep;

  const { data, error } = await supabase.rpc("update_expense", {
    p_expense_id: expenseId,
    p_version: version,
    p_expense: prep.payload,
  });
  if (error) return dbError(error);
  return Response.json({ version: data });
}
