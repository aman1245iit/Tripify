import { apiError, dbError, requireUserId } from "@/lib/api";
import { bodyTooLarge, readReceipt } from "@/lib/receipt-file";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/trip";

const BUCKET = "receipts";
type Ctx = RouteContext<"/api/v1/expenses/[expenseId]/receipt">;

async function start(ctx: Ctx) {
  const { expenseId } = await ctx.params;
  if (!uuidSchema.safeParse(expenseId).success) return null;
  const supabase = await createClient();
  if (!(await requireUserId(supabase)))
    return { supabase, expenseId, unauth: true };
  return { supabase, expenseId, unauth: false };
}

/** View: a short-lived private link to the receipt (current and former members). */
export async function GET(_request: Request, ctx: Ctx) {
  const s = await start(ctx);
  if (!s) return apiError(404, "not_found", "That item no longer exists.");
  if (s.unauth) return apiError(401, "unauthenticated", "Please log in again.");
  const { data } = await s.supabase
    .from("expense_receipts")
    .select("path")
    .eq("expense_id", s.expenseId)
    .maybeSingle();
  if (!data) return apiError(404, "not_found", "No receipt for this expense.");
  const { data: signed, error } = await s.supabase.storage
    .from(BUCKET)
    .createSignedUrl(data.path, 60);
  if (error || !signed)
    return apiError(404, "not_found", "No receipt for this expense.");
  return new Response(null, {
    status: 302,
    headers: {
      Location: signed.signedUrl,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Attach or replace (payer or Admin; checked by Storage policies and set_receipt). */
export async function POST(request: Request, ctx: Ctx) {
  const s = await start(ctx);
  if (!s) return apiError(404, "not_found", "That item no longer exists.");
  if (s.unauth) return apiError(401, "unauthenticated", "Please log in again.");
  if (bodyTooLarge(request))
    return apiError(
      413,
      "validation_failed",
      "The photo must be 5 MB or smaller.",
    );
  const form = await request.formData().catch(() => null);
  if (!form)
    return apiError(422, "validation_failed", "Choose a photo of the receipt.");
  const file = await readReceipt(form);
  if (!file.ok) return apiError(422, "validation_failed", file.message);

  const { data: e } = await s.supabase
    .from("expenses")
    .select("trip_id, trip:trips(status)")
    .eq("id", s.expenseId)
    .maybeSingle<{ trip_id: string; trip: { status: string } | null }>();
  if (!e) return apiError(404, "not_found", "That item no longer exists.");
  if (e.trip?.status === "closed")
    return apiError(
      409,
      "trip_closed",
      "This trip is closed. A trip Admin can reopen it to make changes.",
    );

  const path = `${e.trip_id}/${s.expenseId}/${crypto.randomUUID()}.${file.type.ext}`;
  const up = await s.supabase.storage
    .from(BUCKET)
    .upload(path, file.bytes, { contentType: file.type.mime, upsert: false });
  if (up.error)
    return apiError(
      403,
      "not_payer_or_admin",
      "Only the person who paid or a trip Admin can attach a receipt.",
    );

  const { data: old, error } = await s.supabase.rpc("set_receipt", {
    p_expense_id: s.expenseId,
    p_path: path,
    p_mime: file.type.mime,
    p_size: file.bytes.length,
  });
  if (error) {
    await s.supabase.storage.from(BUCKET).remove([path]);
    return dbError(error);
  }
  if (old) await s.supabase.storage.from(BUCKET).remove([old as string]);
  return new Response(null, { status: 204 });
}

/** Remove (payer or Admin). */
export async function DELETE(_request: Request, ctx: Ctx) {
  const s = await start(ctx);
  if (!s) return apiError(404, "not_found", "That item no longer exists.");
  if (s.unauth) return apiError(401, "unauthenticated", "Please log in again.");
  const { data: path, error } = await s.supabase.rpc("remove_receipt", {
    p_expense_id: s.expenseId,
  });
  if (error) return dbError(error);
  await s.supabase.storage.from(BUCKET).remove([path as string]);
  return new Response(null, { status: 204 });
}
