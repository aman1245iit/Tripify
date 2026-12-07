"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  buttonPrimary,
  buttonSecondary,
  errorText,
  inputClass,
  labelClass,
} from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";
import { toLocalInput } from "@/lib/dates";
import { stopSchema } from "@/lib/validation/itinerary";
import type { Stop } from "@/server/itinerary";

/** Add a stop (at `position`, or at the end) or edit an existing one. */
export function StopDialog({
  tripId,
  version,
  position = null,
  stop,
  trigger,
  triggerClassName = buttonSecondary,
}: {
  tripId: string;
  version: number;
  position?: number | null;
  stop?: Stop;
  trigger: ReactNode;
  triggerClassName?: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [name, setName] = useState("");
  const [arrival, setArrival] = useState("");
  const [departure, setDeparture] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // An edit keeps the version it was filled from, so a live refresh can't let it overwrite newer edits.
  const openedVersion = useRef(version);

  function open() {
    openedVersion.current = version;
    // Filled on open, in the viewer's time zone, so server and browser markup always match.
    setName(stop?.name ?? "");
    setArrival(stop?.arrival_at ? toLocalInput(stop.arrival_at) : "");
    setDeparture(stop?.departure_at ? toLocalInput(stop.departure_at) : "");
    setNotes(stop?.notes ?? "");
    setError(null);
    ref.current?.showModal();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const iso = (local: string) => (local ? new Date(local).toISOString() : "");
    const parsed = stopSchema.safeParse({
      name,
      arrival_at: iso(arrival),
      departure_at: iso(departure),
      notes,
    });
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message ?? "Check the details.");
    setPending(true);
    const r = await apiCall(
      `/api/v1/trips/${tripId}/itinerary`,
      "POST",
      stop
        ? {
            op: "update",
            version: openedVersion.current,
            stop_id: stop.id,
            stop: parsed.data,
          }
        : { op: "add", version, position, stop: parsed.data },
    );
    setPending(false);
    if (!r.ok) {
      // An add only needs the latest route: refresh so pressing Add again works without a reload.
      if (!stop) router.refresh();
      return setError(r.message);
    }
    ref.current?.close();
    router.refresh();
  }

  const title = stop ? `Edit ${stop.name}` : "Add a stop";
  return (
    <>
      <button type="button" onClick={open} className={triggerClassName}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={`${id}-title`}
        className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-xl border border-border bg-surface p-6 text-text backdrop:bg-black/40"
      >
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            {title}
          </h2>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-name`} className={labelClass}>
              Place
            </label>
            <input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              required
              placeholder="e.g. Jaipur"
              className={inputClass}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={`${id}-arr`} className={labelClass}>
                Arrive{" "}
                <span className="font-normal text-text-secondary">
                  (optional)
                </span>
              </label>
              <input
                id={`${id}-arr`}
                type="datetime-local"
                value={arrival}
                onChange={(e) => setArrival(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`${id}-dep`} className={labelClass}>
                Leave{" "}
                <span className="font-normal text-text-secondary">
                  (optional)
                </span>
              </label>
              <input
                id={`${id}-dep`}
                type="datetime-local"
                value={departure}
                onChange={(e) => setDeparture(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-notes`} className={labelClass}>
              Notes{" "}
              <span className="font-normal text-text-secondary">
                (optional)
              </span>
            </label>
            <textarea
              id={`${id}-notes`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              rows={2}
              className={inputClass}
            />
          </div>
          {error && (
            <p role="alert" className={errorText}>
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className={buttonSecondary}
              onClick={() => ref.current?.close()}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={buttonPrimary}
              disabled={pending}
              aria-busy={pending}
            >
              {pending ? "Saving…" : stop ? "Save stop" : "Add stop"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
