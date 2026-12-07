import { apiError, dbError } from "@/lib/api";
import { bodyTooLarge, readReceipt } from "@/lib/receipt-file";
import { createClient } from "@/lib/supabase/server";
import {
  RECEIPT_JSON_SCHEMA,
  receiptScanSchema,
} from "@/lib/validation/receipt-scan";
import { AiError, aiEnabled, generateJson } from "@/server/gemini";
import { getTripAccess } from "@/server/trips";

/** Read a receipt photo and suggest expense fields. Nothing is saved; the person reviews the result. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/receipts/scan">,
) {
  const { tripId } = await ctx.params;
  const access = await getTripAccess(tripId);
  if (!access) return apiError(404, "not_found", "Trip not found.");
  if (!access.canChange)
    return apiError(409, "not_member", "You can't add expenses to this trip.");
  if (!aiEnabled())
    return apiError(503, "ai_unavailable", "Receipt reading isn't set up yet.");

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

  const supabase = await createClient();
  const { data: allowed, error } = await supabase.rpc("consume_ai_quota", {
    p_kind: "receipt_scan",
  });
  if (error) return dbError(error);
  if (!allowed)
    return apiError(
      429,
      "ai_limit",
      "You've reached today's limit of 20 receipt scans.",
    );

  try {
    const raw = await generateJson({
      system:
        "You read photos of receipts and bills. Extract only what is printed. Leave a field out if you are not sure. Never include card numbers or personal names.",
      input: [
        {
          type: "text",
          text: "Extract the expense details from this receipt.",
        },
        {
          type: "image",
          data: Buffer.from(file.bytes).toString("base64"),
          mime_type: file.type.mime,
        },
      ],
      schema: RECEIPT_JSON_SCHEMA,
    });
    return Response.json(receiptScanSchema.parse(raw ?? {}));
  } catch (e) {
    if (e instanceof AiError)
      return apiError(
        e.kind === "busy" ? 429 : 502,
        "ai_" + e.kind,
        `${e.message} Fill in the details yourself.`,
      );
    return apiError(
      502,
      "ai_unavailable",
      "Couldn't read the receipt. Fill in the details yourself.",
    );
  }
}
