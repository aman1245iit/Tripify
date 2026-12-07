import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { toMinor } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";
import { transferSchema } from "@/lib/validation/transfer";
import { firstIssue, uuidSchema } from "@/lib/validation/trip";

/** Record a payment (user-reported). Payer, receiver or Admin; checked in record_transfer. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/transfers">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success)
    return apiError(404, "not_found", "Trip not found.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const parsed = transferSchema.safeParse(await readJson(request));
  if (!parsed.success)
    return apiError(422, "validation_failed", firstIssue(parsed.error));
  const t = parsed.data;

  const { data: trip } = await supabase
    .from("trips")
    .select("base_currency")
    .eq("id", tripId)
    .maybeSingle();
  if (!trip) return apiError(404, "not_found", "Trip not found.");
  let amount: number;
  try {
    amount = toMinor(t.amount, trip.base_currency);
  } catch {
    return apiError(
      422,
      "validation_failed",
      `Check the amount's decimal places for ${trip.base_currency}.`,
    );
  }
  if (amount <= 0)
    return apiError(422, "validation_failed", "Enter an amount above zero.");

  const { data, error } = await supabase.rpc("record_transfer", {
    p_trip_id: tripId,
    p_request_id: t.request_id,
    p_from: t.from_user,
    p_to: t.to_user,
    p_amount: amount,
  });
  if (error) return dbError(error);
  return Response.json({ id: data }, { status: 201 });
}
