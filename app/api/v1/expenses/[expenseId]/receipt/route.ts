import type { SupabaseClient } from "@supabase/supabase-js";
import {
  apiError,
  dbError,
  invalid,
  noContent,
  notFound,
  signedInClient,
} from "@/lib/api";
import { bodyTooLarge, readReceipt } from "@/lib/receipt-file";
import { uuidSchema } from "@/lib/validation/trip";

const BUCKET = "receipts";
type Ctx = RouteContext<"/api/v1/expenses/[expenseId]/receipt">;

/** Valid expense id and a signed-in caller, or the 404/401 response to return. */
async function start(
  ctx: Ctx,
): Promise<{ supabase: SupabaseClient; expenseId: string } | Response> {
  const { expenseId } = await ctx.params;
  if (!uuidSchema.safeParse(expenseId).success) return notFound();
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;
  return { supabase, expenseId };
}

/** View: a short-lived private link to the receipt (current and former members). */
export async function GET(_request: Request, ctx: Ctx) {
  const s = await start(ctx);
  if (s instanceof Response) return s;
  const { data } = await s.supabase
    .from("expense_receipts")
    .select("path")
    .eq("expense_id", s.expenseId)
    .maybeSingle();
  if (!data) return notFound("No receipt for this expense.");
  const { data: signed, error } = await s.supabase.storage
    .from(BUCKET)
    .createSignedUrl(data.path, 60);
  if (error || !signed) return notFound("No receipt for this expense.");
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
  if (s instanceof Response) return s;
  if (bodyTooLarge(request))
    return apiError(
      413,
      "validation_failed",
      "The photo must be 5 MB or smaller.",
    );
  const form = await request.formData().catch(() => null);
  if (!form) return invalid("Choose a photo of the receipt.");
  const file = await readReceipt(form);
  if (!file.ok) return invalid(file.message);

  const { data: e } = await s.supabase
    .from("expenses")
    .select("trip_id, trip:trips(status)")
    .eq("id", s.expenseId)
    .maybeSingle<{ trip_id: string; trip: { status: string } | null }>();
  if (!e) return notFound();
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
  if (typeof old === "string")
    await s.supabase.storage.from(BUCKET).remove([old]);
  return noContent();
}

/** Remove (payer or Admin). */
export async function DELETE(_request: Request, ctx: Ctx) {
  const s = await start(ctx);
  if (s instanceof Response) return s;
  const { data: path, error } = await s.supabase.rpc("remove_receipt", {
    p_expense_id: s.expenseId,
  });
  if (error) return dbError(error);
  if (typeof path === "string")
    await s.supabase.storage.from(BUCKET).remove([path]);
  return noContent();
}
