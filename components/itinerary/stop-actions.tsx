"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { buttonSecondary, errorText } from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";

const small = `${buttonSecondary} px-2 py-1 text-sm`;

/** Move a stop up/down (keyboard-friendly reordering) or remove it. */
export function StopActions({
  tripId,
  version,
  stopId,
  name,
  index,
  count,
}: {
  tripId: string;
  version: number;
  stopId: string;
  name: string;
  index: number;
  count: number;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function move(position: number) {
    setPending(true);
    setError(null);
    const r = await apiCall(`/api/v1/trips/${tripId}/itinerary`, "POST", {
      op: "move",
      version,
      stop_id: stopId,
      position,
    });
    setPending(false);
    if (!r.ok) return setError(r.message);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        className={small}
        disabled={pending || index === 0}
        onClick={() => move(index - 1)}
        aria-label={`Move ${name} up`}
      >
        <ArrowUp className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={small}
        disabled={pending || index === count - 1}
        onClick={() => move(index + 1)}
        aria-label={`Move ${name} down`}
      >
        <ArrowDown className="size-4" aria-hidden="true" />
      </button>
      <ConfirmDialog
        trigger={
          <>
            <Trash2 className="size-4" aria-hidden="true" />
            <span className="sr-only">Remove {name}</span>
          </>
        }
        triggerClassName={small}
        title={`Remove ${name}?`}
        confirmLabel="Remove stop"
        destructive
        onConfirm={async () => {
          const r = await apiCall(`/api/v1/trips/${tripId}/itinerary`, "POST", {
            op: "remove",
            version,
            stop_id: stopId,
          });
          if (!r.ok) return r.message;
          router.refresh();
          return null;
        }}
      >
        The stop and its notes are removed. The stops before and after it are
        joined by a new leg.
      </ConfirmDialog>
      {error && (
        <p role="alert" className={`w-full ${errorText}`}>
          {error}
        </p>
      )}
    </div>
  );
}
