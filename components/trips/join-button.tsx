"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonPrimary, errorText } from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";

export function JoinButton({ code }: { code: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setPending(true);
    setError(null);
    const r = await apiCall<{ tripId: string }>(
      `/api/v1/invitations/${code}/join`,
      "POST",
    );
    if (!r.ok) {
      setPending(false);
      return setError(r.message);
    }
    router.push(`/trips/${r.data.tripId}`);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        className={buttonPrimary}
        onClick={join}
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Joining…" : "Join trip"}
      </button>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
    </div>
  );
}
