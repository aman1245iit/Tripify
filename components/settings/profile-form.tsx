"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { saveProfile } from "./profile-api";

export function ProfileForm({ displayName }: { displayName: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(
      new FormData(e.currentTarget).get("display_name") ?? "",
    );
    setStatus("saving");
    setError(null);
    const err = await saveProfile({ display_name: name });
    if (err) {
      setError(err);
      setStatus("idle");
      return;
    }
    setStatus("saved");
    router.refresh(); // re-render server parts that show the name (e.g. dashboard greeting)
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3"
      onChange={() => setStatus("idle")}
    >
      <label
        htmlFor="display_name"
        className="block text-sm font-medium text-text"
      >
        Display name
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="display_name"
          name="display_name"
          defaultValue={displayName}
          required
          maxLength={80}
          autoComplete="name"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "display_name-error" : "display_name-hint"}
          className="w-full rounded-md border border-border bg-surface px-3 py-2 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:max-w-sm"
        />
        <button
          type="submit"
          disabled={status === "saving"}
          className="rounded-md bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
        >
          {status === "saving" ? "Saving…" : "Save"}
        </button>
      </div>
      {error ? (
        <p
          id="display_name-error"
          role="alert"
          className="text-sm font-medium text-danger"
        >
          {error}
        </p>
      ) : (
        <p
          id="display_name-hint"
          className="text-sm text-text-secondary"
          aria-live="polite"
        >
          {status === "saved" ? (
            <span className="inline-flex items-center gap-1 font-medium text-text">
              <Check className="size-4 text-success" aria-hidden="true" /> Saved
            </span>
          ) : (
            "Shown to people on your trips."
          )}
        </p>
      )}
    </form>
  );
}
