import { z } from "zod";
import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/trip";

const bodySchema = z.strictObject({ status: z.enum(["closed", "active"]) });

/** Close or reopen the trip (active Admin only; docs/DECISIONS.md "Closure lock", "Reopen"). */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/status">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success)
    return apiError(404, "not_found", "Trip not found.");
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");
  const parsed = bodySchema.safeParse(await readJson(request));
  if (!parsed.success)
    return apiError(422, "validation_failed", "Choose close or reopen.");

  const { error } = await supabase.rpc(
    parsed.data.status === "closed" ? "close_trip" : "reopen_trip",
    { p_trip_id: tripId },
  );
  if (error) return dbError(error);
  return new Response(null, { status: 204 });
}
