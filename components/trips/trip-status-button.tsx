"use client";

import { Lock, LockOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiCall } from "@/lib/api-client";

/** Close (or reopen) the trip, with confirmation. Admin only; the server checks again. */
export function TripStatusButton({
  tripId,
  tripName,
  closed,
}: {
  tripId: string;
  tripName: string;
  closed: boolean;
}) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        closed ? (
          <>
            <LockOpen className="size-4" aria-hidden="true" /> Reopen trip
          </>
        ) : (
          <>
            <Lock className="size-4" aria-hidden="true" /> Close trip
          </>
        )
      }
      title={closed ? `Reopen ${tripName}?` : `Close ${tripName}?`}
      confirmLabel={closed ? "Reopen trip" : "Close trip"}
      onConfirm={async () => {
        const r = await apiCall(`/api/v1/trips/${tripId}/status`, "POST", {
          status: closed ? "active" : "closed",
        });
        if (!r.ok) return r.message;
        router.refresh();
        return null;
      }}
    >
      {closed
        ? "Everyone can add and edit expenses, the itinerary and members again."
        : "Expenses, the itinerary, members and trip details can no longer be changed. Payments between members can still be recorded so everyone can settle up. An Admin can reopen the trip later."}
    </ConfirmDialog>
  );
}
