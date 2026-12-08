import {
  dbError,
  invalid,
  notFound,
  readJson,
  signedInClient,
} from "@/lib/api";
import { toMinor } from "@/lib/finance/money";
import { transferSchema } from "@/lib/validation/transfer";
import { firstIssue, uuidSchema } from "@/lib/validation/trip";

/** Record a payment (user-reported). Payer, receiver or Admin; checked in record_transfer. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/transfers">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success) return notFound("Trip not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const parsed = transferSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(firstIssue(parsed.error));
  const t = parsed.data;

  const { data: trip } = await supabase
    .from("trips")
    .select("base_currency")
    .eq("id", tripId)
    .maybeSingle();
  if (!trip) return notFound("Trip not found.");
  let amount: number;
  try {
    amount = toMinor(t.amount, trip.base_currency);
  } catch {
    return invalid(
      `Check the amount's decimal places for ${trip.base_currency}.`,
    );
  }
  if (amount <= 0) return invalid("Enter an amount above zero.");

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
