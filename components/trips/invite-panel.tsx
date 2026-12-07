"use client";

import { Check, Copy, Link2, RefreshCw } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  buttonPrimary,
  buttonSecondary,
  errorText,
  inputClass,
} from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";

const noop = () => () => {};

/** Admin-only invite link + code, with copy and regenerate. */
export function InvitePanel({
  tripId,
  initialCode,
}: {
  tripId: string;
  initialCode: string | null;
}) {
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const origin = useSyncExternalStore(
    noop,
    () => location.origin,
    () => "",
  );
  const link = code ? `${origin}/join/${code}` : "";

  async function create() {
    setPending(true);
    setError(null);
    const r = await apiCall<{ code: string }>(
      `/api/v1/trips/${tripId}/invitation`,
      "POST",
    );
    setPending(false);
    if (r.ok) setCode(r.data.code);
    else setError(r.message);
  }

  async function copy(what: "link" | "code", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("Couldn't copy. Select the text and copy it manually.");
    }
  }

  if (!code) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          className={buttonPrimary}
          onClick={create}
          disabled={pending}
          aria-busy={pending}
        >
          <Link2 className="size-4" aria-hidden="true" />
          {pending ? "Creating…" : "Create invite link"}
        </button>
        {error && (
          <p role="alert" className={errorText}>
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {[
        { what: "link" as const, label: "Invite link", value: link },
        { what: "code" as const, label: "Join code", value: code },
      ].map(({ what, label, value }) => (
        <div key={what} className="space-y-1.5">
          <label
            htmlFor={`invite-${what}`}
            className="block text-sm font-medium text-text"
          >
            {label}
          </label>
          <div className="flex gap-2">
            <input
              id={`invite-${what}`}
              readOnly
              value={value}
              className={`${inputClass} font-mono text-sm`}
              onFocus={(e) => e.currentTarget.select()}
            />
            <button
              type="button"
              className={buttonSecondary}
              onClick={() => copy(what, value)}
              aria-label={`Copy ${label.toLowerCase()}`}
            >
              {copied === what ? (
                <Check className="size-4 text-success" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {copied === what ? "Copied" : "Copy"}
              </span>
            </button>
          </div>
        </div>
      ))}
      <p aria-live="polite" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </p>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
      <ConfirmDialog
        trigger={
          <>
            <RefreshCw className="size-4" aria-hidden="true" /> Create new link
          </>
        }
        title="Replace the invite link?"
        confirmLabel="Create new link"
        destructive
        onConfirm={async () => {
          const r = await apiCall<{ code: string }>(
            `/api/v1/trips/${tripId}/invitation/regenerate`,
            "POST",
          );
          if (!r.ok) return r.message;
          setCode(r.data.code);
          return null;
        }}
      >
        The current link and code will stop working. People who already joined
        stay in the trip.
      </ConfirmDialog>
    </div>
  );
}
