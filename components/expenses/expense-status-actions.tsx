"use client";

import { RotateCcw, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiCall } from "@/lib/api-client";

/** Cancel (soft delete) or restore an expense. Payer or Admin; both are kept in history. */
export function ExpenseStatusActions({
  expenseId,
  version,
  cancelled,
}: {
  expenseId: string;
  version: number;
  cancelled: boolean;
}) {
  const router = useRouter();
  const action = cancelled ? "restore" : "cancel";
  return (
    <ConfirmDialog
      trigger={
        cancelled ? (
          <>
            <RotateCcw className="size-4" aria-hidden="true" /> Restore
          </>
        ) : (
          <>
            <XCircle className="size-4" aria-hidden="true" /> Cancel expense
          </>
        )
      }
      title={cancelled ? "Restore this expense?" : "Cancel this expense?"}
      confirmLabel={cancelled ? "Restore" : "Cancel expense"}
      destructive={!cancelled}
      onConfirm={async () => {
        const r = await apiCall(
          `/api/v1/expenses/${expenseId}/${action}`,
          "POST",
          { version },
        );
        if (!r.ok) return r.message;
        router.refresh();
        return null;
      }}
    >
      {cancelled
        ? "It will count in balances again (if it is paid, not planned)."
        : "It stays visible as Cancelled and stops counting in balances. You can restore it later."}
    </ConfirmDialog>
  );
}
