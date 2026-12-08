import { z } from "zod";
import {
  dbError,
  invalid,
  noContent,
  notFound,
  readJson,
  signedInClient,
} from "@/lib/api";
import { uuidSchema } from "@/lib/validation/trip";

const bodySchema = z.strictObject({ status: z.enum(["closed", "active"]) });

/** Close or reopen the trip (active Admin only; docs/DECISIONS.md "Closure lock", "Reopen"). */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/status">,
) {
  const { tripId } = await ctx.params;
  if (!uuidSchema.safeParse(tripId).success) return notFound("Trip not found.");
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;
  const parsed = bodySchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid("Choose close or reopen.");

  const { error } = await supabase.rpc(
    parsed.data.status === "closed" ? "close_trip" : "reopen_trip",
    { p_trip_id: tripId },
  );
  return error ? dbError(error) : noContent();
}
