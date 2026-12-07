"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { buttonSecondary, errorText, inputClass } from "@/components/ui/styles";

/** Accepts a join code or a full invite link and opens the join page. */
export function JoinCodeForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    const code = raw.split("/join/").pop()?.split(/[?#]/)[0] ?? "";
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(code))
      return setError("That doesn't look like a valid code or link.");
    setError(null);
    router.push(`/join/${code}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-1.5">
      <label
        htmlFor="join-code"
        className="block text-sm font-medium text-text"
      >
        Have an invite code or link?
      </label>
      <div className="flex gap-2">
        <input
          id="join-code"
          name="code"
          autoComplete="off"
          placeholder="Paste code or link"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "join-code-error" : undefined}
          className={`${inputClass} sm:max-w-sm`}
        />
        <button type="submit" className={buttonSecondary}>
          Join
        </button>
      </div>
      {error && (
        <p id="join-code-error" className={errorText}>
          {error}
        </p>
      )}
    </form>
  );
}
