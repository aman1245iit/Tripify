import { apiCall, apiUpload } from "@/lib/api-client";
import type { ExpenseInput } from "@/lib/validation/expense";

/**
 * Create or update an expense, then attach the receipt if one was picked.
 * Returns the expense ID, or a message to show in the form.
 */
export async function saveExpense({
  tripId,
  expenseId,
  baseVersion,
  requestId,
  data,
  receipt,
}: {
  tripId: string;
  /** Set when editing; leave out to create. */
  expenseId?: string;
  /** The version the edit form was filled from, so a stale form can't overwrite newer edits. */
  baseVersion?: number;
  /** Same ID on retry = no duplicate expense. */
  requestId: string;
  data: ExpenseInput;
  receipt: File | null;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const r = expenseId
    ? await apiCall<{ version: number }>(
        `/api/v1/expenses/${expenseId}`,
        "PATCH",
        { ...data, version: baseVersion },
      )
    : await apiCall<{ id: string }>(
        `/api/v1/trips/${tripId}/expenses`,
        "POST",
        {
          ...data,
          request_id: requestId,
        },
      );
  if (!r.ok) return { ok: false, message: r.message };
  const id = expenseId ?? (r.data as { id: string }).id;
  if (receipt) {
    const up = await apiUpload(`/api/v1/expenses/${id}/receipt`, receipt);
    // Saving again is safe: the same request ID returns this expense instead of a duplicate.
    if (!up.ok)
      return {
        ok: false,
        message: `The expense was saved, but the receipt couldn't be attached: ${up.message} Press save again to retry.`,
      };
  }
  return { ok: true, id };
}
