import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { firstIssue, tripSchema } from "@/lib/validation/trip";

/** Create a trip; the caller becomes its Admin. */
export async function POST(request: Request) {
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");

  const parsed = tripSchema.safeParse(await readJson(request));
  if (!parsed.success)
    return apiError(422, "validation_failed", firstIssue(parsed.error));
  const t = parsed.data;

  const { data, error } = await supabase.rpc("create_trip", {
    p_name: t.name,
    p_origin: t.origin,
    p_destination: t.destination,
    p_start_date: t.start_date,
    p_end_date: t.end_date,
    p_base_currency: t.base_currency,
  });
  if (error) return dbError(error);
  return Response.json({ id: data }, { status: 201 });
}
