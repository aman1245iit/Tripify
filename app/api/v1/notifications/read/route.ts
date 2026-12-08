import { z } from "zod";
import {
  dbError,
  invalid,
  noContent,
  readJson,
  signedInClient,
} from "@/lib/api";

// ids: mark these; omitted/null: mark all. Only the caller's own rows change (checked in SQL).
const bodySchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(100).nullable().optional(),
});

/** Mark some or all of the caller's notifications as read. */
export async function POST(request: Request) {
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;
  const parsed = bodySchema.safeParse((await readJson(request)) ?? {});
  if (!parsed.success) return invalid("Invalid notification list.");
  const { error } = await supabase.rpc("mark_notifications_read", {
    p_ids: parsed.data.ids ?? null,
  });
  return error ? dbError(error) : noContent();
}
