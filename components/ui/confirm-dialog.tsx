"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import {
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
  errorText,
} from "./styles";

/**
 * A trigger button that opens a native modal <dialog> (focus trap + Esc built in).
 * `onConfirm` returns an error message to show, or null to close.
 */
export function ConfirmDialog({
  trigger,
  triggerClassName = buttonSecondary,
  title,
  children,
  confirmLabel,
  destructive = false,
  onConfirm,
}: {
  trigger: ReactNode;
  triggerClassName?: string;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<string | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setError(null);
    const err = await onConfirm();
    setPending(false);
    if (err) setError(err);
    else ref.current?.close();
  }

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={() => ref.current?.showModal()}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={() => setError(null)}
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-border bg-surface p-6 text-text backdrop:bg-black/40"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <div className="mt-2 text-sm text-text-secondary">{children}</div>
        {error && (
          <p role="alert" className={`mt-3 ${errorText}`}>
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className={buttonSecondary}
            onClick={() => ref.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className={destructive ? buttonDanger : buttonPrimary}
            onClick={confirm}
            disabled={pending}
            aria-busy={pending}
          >
            {pending ? "Please wait…" : confirmLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
