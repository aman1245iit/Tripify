import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { versionSchema } from "@/lib/validation/expense";
import { firstIssue, uuidSchema } from "@/lib/validation/trip";

const FUNCTIONS = {
  cancel: "cancel_expense",
  restore: "restore_expense",
} as const;

/** POST /api/v1/expenses/{id}/cancel | /restore with { version }. Payer or Admin. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/expenses/[expenseId]/[action]">,
) {
  const { expenseId, action } = await ctx.params;
  const fn = FUNCTIONS[action as keyof typeof FUNCTIONS];
  if (!fn || !uuidSchema.safeParse(expenseId).success)
    return apiError(404, "not_found", "That item no longer exists.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const parsed = versionSchema.safeParse(await readJson(request));
  if (!parsed.success)
    return apiError(422, "validation_failed", firstIssue(parsed.error));

  const { data, error } = await supabase.rpc(fn, {
    p_expense_id: expenseId,
    p_version: parsed.data.version,
  });
  if (error) return dbError(error);
  return Response.json({ version: data });
}
