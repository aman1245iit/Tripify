"use client";

import { Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { buttonSecondary } from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";

export function UndoPaymentButton({ transferId }: { transferId: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <>
          <Undo2 className="size-4" aria-hidden="true" /> Undo
        </>
      }
      triggerClassName={`${buttonSecondary} px-2.5 py-1 text-sm`}
      title="Undo this payment?"
      confirmLabel="Undo payment"
      destructive
      onConfirm={async () => {
        const r = await apiCall(`/api/v1/transfers/${transferId}/undo`, "POST");
        if (!r.ok) return r.message;
        router.refresh();
        return null;
      }}
    >
      Balances go back to how they were before it was recorded. It stays in the
      list as undone.
    </ConfirmDialog>
  );
}
