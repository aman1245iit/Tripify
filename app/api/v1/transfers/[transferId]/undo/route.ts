import { dbError, noContent, notFound, signedInClient } from "@/lib/api";
import { uuidSchema } from "@/lib/validation/trip";

/** Undo a recorded payment. The person who recorded it or an Admin; the row stays visible. */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/transfers/[transferId]/undo">,
) {
  const { transferId } = await ctx.params;
  if (!uuidSchema.safeParse(transferId).success) return notFound();
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;
  const { error } = await supabase.rpc("undo_transfer", {
    p_transfer_id: transferId,
  });
  return error ? dbError(error) : noContent();
}
