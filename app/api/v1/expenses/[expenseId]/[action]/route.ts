import {
  dbError,
  invalid,
  notFound,
  readJson,
  signedInClient,
} from "@/lib/api";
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
  const fn = Object.hasOwn(FUNCTIONS, action)
    ? FUNCTIONS[action as keyof typeof FUNCTIONS]
    : undefined;
  if (!fn || !uuidSchema.safeParse(expenseId).success) return notFound();
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const parsed = versionSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(firstIssue(parsed.error));

  const { data, error } = await supabase.rpc(fn, {
    p_expense_id: expenseId,
    p_version: parsed.data.version,
  });
  if (error) return dbError(error);
  return Response.json({ version: data });
}
