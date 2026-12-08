import {
  dbError,
  invalid,
  notFound,
  readJson,
  signedInClient,
} from "@/lib/api";
import { createExpenseSchema } from "@/lib/validation/expense";
import { firstIssue, uuidSchema } from "@/lib/validation/trip";
import { prepareExpense } from "@/server/expenses";

/** Add an expense. Any active member; splits are recomputed here and re-checked in create_expense. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/expenses">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success) return notFound("Trip not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const parsed = createExpenseSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(firstIssue(parsed.error));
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
