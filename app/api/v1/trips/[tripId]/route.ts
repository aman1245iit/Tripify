import {
  dbError,
  invalid,
  noContent,
  notFound,
  readJson,
  signedInClient,
} from "@/lib/api";
import { firstIssue, tripSchema, uuidSchema } from "@/lib/validation/trip";

/** Update trip details. Admin only (enforced in update_trip). */
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success) return notFound("Trip not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;

  const parsed = tripSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(firstIssue(parsed.error));
  const t = parsed.data;

  const { error } = await supabase.rpc("update_trip", {
    p_trip_id: tripId,
    p_name: t.name,
    p_origin: t.origin,
    p_destination: t.destination,
    p_start_date: t.start_date,
    p_end_date: t.end_date,
    p_base_currency: t.base_currency,
  });
  return error ? dbError(error) : noContent();
}
