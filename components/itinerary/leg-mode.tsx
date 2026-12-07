"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { errorText, inputClass } from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";
import { TRAVEL_MODES, type TravelMode } from "@/lib/validation/itinerary";

/** Transport for one leg; saves as soon as it changes. */
export function LegMode({
  tripId,
  version,
  segmentId,
  mode,
  notes,
  label,
}: {
  tripId: string;
  version: number;
  segmentId: string;
  mode: TravelMode | null;
  notes: string | null;
  label: string;
}) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState<string>(mode ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function change(next: string) {
    const prev = value;
    setValue(next);
    setPending(true);
    setError(null);
    const r = await apiCall(`/api/v1/trips/${tripId}/itinerary`, "POST", {
      op: "segment",
      version,
      segment_id: segmentId,
      mode: next,
      notes: notes ?? "",
    });
    setPending(false);
    if (!r.ok) {
      setValue(prev);
      return setError(r.message);
    }
    router.refresh();
  }

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={pending}
        aria-busy={pending}
        onChange={(e) => change(e.target.value)}
        className={`${inputClass} w-auto py-1.5 text-sm`}
      >
        <option value="">Choose transport</option>
        {Object.entries(TRAVEL_MODES).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
    </div>
  );
}
