import {
  dbError,
  invalid,
  notFound,
  readJson,
  signedInClient,
} from "@/lib/api";
import { updateExpenseSchema } from "@/lib/validation/expense";
import { firstIssue, uuidSchema } from "@/lib/validation/trip";
import { prepareExpense } from "@/server/expenses";

/** Edit an expense or mark it actual. Payer or Admin; stale versions get 409. */
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/v1/expenses/[expenseId]">,
) {
  const { expenseId } = await ctx.params;
  if (!uuidSchema.safeParse(expenseId).success) return notFound();
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const parsed = updateExpenseSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(firstIssue(parsed.error));
  const { version, ...input } = parsed.data;

  const { data: row } = await supabase
    .from("expenses")
    .select("trip_id")
    .eq("id", expenseId)
    .maybeSingle();
  if (!row) return notFound();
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
