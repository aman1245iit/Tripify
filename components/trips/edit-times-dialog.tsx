"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import {
  buttonPrimary,
  buttonSecondary,
  errorText,
  inputClass,
  labelClass,
} from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";

/** ISO instant -> value for <input type="datetime-local"> in the viewer's time zone. */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Admin correction of one membership period. The server re-validates and audits it. */
export function EditTimesDialog({
  membershipId,
  name,
  joinedAt,
  leftAt,
}: {
  membershipId: string;
  name: string;
  joinedAt: string;
  leftAt: string | null;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [joined, setJoined] = useState("");
  const [left, setLeft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function open() {
    // Computed on open (not during render) so server and browser markup always match.
    setJoined(toLocalInput(joinedAt));
    setLeft(leftAt ? toLocalInput(leftAt) : "");
    setError(null);
    ref.current?.showModal();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!joined) return setError("Join time is required.");
    setPending(true);
    const r = await apiCall(`/api/v1/memberships/${membershipId}`, "PATCH", {
      joined_at: new Date(joined).toISOString(),
      left_at: left ? new Date(left).toISOString() : null,
    });
    setPending(false);
    if (!r.ok) return setError(r.message);
    ref.current?.close();
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={`${buttonSecondary} px-2.5 py-1.5 text-sm`}
      >
        <Pencil className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Edit times</span>
        <span className="sr-only"> for {name}</span>
      </button>
      <dialog
        ref={ref}
        aria-labelledby={`${id}-title`}
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-border bg-surface p-6 text-text backdrop:bg-black/40"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            Edit times for {name}
          </h2>
          <p className="text-sm text-text-secondary">
            Changes who is included in expenses by default. This edit is
            recorded in the trip history.
          </p>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-joined`} className={labelClass}>
              Joined
            </label>
            <input
              id={`${id}-joined`}
              type="datetime-local"
              required
              value={joined}
              onChange={(e) => setJoined(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-left`} className={labelClass}>
              Left
            </label>
            <input
              id={`${id}-left`}
              type="datetime-local"
              value={left}
              onChange={(e) => setLeft(e.target.value)}
              aria-describedby={`${id}-left-hint`}
              className={inputClass}
            />
            <p id={`${id}-left-hint`} className="text-sm text-text-secondary">
              Leave empty if they are still on the trip.
            </p>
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
              {pending ? "Saving…" : "Save times"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
