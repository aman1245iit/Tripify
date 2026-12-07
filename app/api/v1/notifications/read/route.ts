import { z } from "zod";
import { apiError, dbError, readJson, requireUserId } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

// ids: mark these; omitted/null: mark all. Only the caller's own rows change (checked in SQL).
const bodySchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(100).nullable().optional(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return apiError(401, "unauthenticated", "Please log in again.");
  const parsed = bodySchema.safeParse((await readJson(request)) ?? {});
  if (!parsed.success)
    return apiError(422, "validation_failed", "Invalid notification list.");
  const { error } = await supabase.rpc("mark_notifications_read", {
    p_ids: parsed.data.ids ?? null,
  });
  if (error) return dbError(error);
  return new Response(null, { status: 204 });
}
