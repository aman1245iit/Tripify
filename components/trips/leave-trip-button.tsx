"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiCall } from "@/lib/api-client";

export function LeaveTripButton({
  tripId,
  tripName,
}: {
  tripId: string;
  tripName: string;
}) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <>
          <LogOut className="size-4" aria-hidden="true" /> Leave trip
        </>
      }
      title={`Leave ${tripName}?`}
      confirmLabel="Leave trip"
      destructive
      onConfirm={async () => {
        const r = await apiCall(`/api/v1/trips/${tripId}/leave`, "POST");
        if (!r.ok) return r.message;
        router.refresh();
        return null;
      }}
    >
      From now on you won&apos;t be included in new expenses by default. You
      keep seeing this trip and what you owe, and you can rejoin with an invite
      link.
    </ConfirmDialog>
  );
}
