"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { buttonSecondary, errorText } from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";
import type { Suggestion } from "@/lib/validation/suggestions";

/** On-demand, advisory travel ideas. Nothing is saved or added to the itinerary (UX_FLOWS §14). */
export function TripSuggestions({ tripId }: { tripId: string }) {
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function ask() {
    setPending(true);
    setError(null);
    const r = await apiCall<{ suggestions: Suggestion[] }>(
      `/api/v1/trips/${tripId}/suggestions`,
      "POST",
    );
    setPending(false);
    if (!r.ok) return setError(r.message);
    setItems(r.data.suggestions);
  }

  return (
    <section className="space-y-3" aria-labelledby="ideas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="ideas" className="font-semibold text-text">
            Travel ideas
          </h3>
          <p className="text-sm text-text-secondary">
            AI suggestions from Google Gemini, based only on the places and
            dates. Check details before you rely on them.
          </p>
        </div>
        <button
          type="button"
          className={buttonSecondary}
          onClick={ask}
          disabled={pending}
          aria-busy={pending}
        >
          <Sparkles className="size-4" aria-hidden="true" />
          {pending ? "Thinking…" : items ? "Get new ideas" : "Get ideas"}
        </button>
      </div>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
      {items && (
        <div role="status">
          {items.length === 0 ? (
            <p className="text-sm text-text-secondary">
              No ideas this time. Try again.
            </p>
          ) : (
            <ul className="space-y-2">
              {items.map((s, i) => (
                <li key={i} className="rounded-lg border border-border p-3">
                  <p className="font-medium text-text">{s.title}</p>
                  <p className="mt-0.5 text-sm text-text">{s.detail}</p>
                  {s.near && (
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Near {s.near}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
