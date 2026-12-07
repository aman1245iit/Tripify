"use client";

import { Plus, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  buttonPrimary,
  buttonSecondary,
  errorText,
} from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";
import { addDraftStops, DRAFT_EVENT } from "@/lib/draft-stops";
import type { DraftStop, Suggestion } from "@/lib/validation/suggestions";

/**
 * On-demand, advisory travel ideas plus an AI route draft (DECISIONS "AI route drafts"). The draft
 * is a preview: nothing is saved until the user ticks stops and picks "Add selected stops".
 */
export function TripSuggestions({
  tripId,
  version,
  canEdit,
}: {
  tripId: string;
  version: number;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [draft, setDraft] = useState<DraftStop[]>([]);
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [adding, setAdding] = useState(false);

  // Show the unsaved draft on the route map as a dashed line (proposal §4E step 4).
  useEffect(() => {
    const send = (names: string[]) => {
      window.dispatchEvent(new CustomEvent(DRAFT_EVENT, { detail: names }));
    };
    send(draft.map((d) => d.name));
    return () => send([]);
  }, [draft]);

  async function ask() {
    setPending(true);
    setError(null);
    setDone(null);
    const r = await apiCall<{ suggestions: Suggestion[]; draft?: DraftStop[] }>(
      `/api/v1/trips/${tripId}/suggestions`,
      "POST",
    );
    setPending(false);
    if (!r.ok) return setError(r.message);
    setItems(r.data.suggestions);
    setDraft(r.data.draft ?? []);
    setChosen(new Set());
  }

  async function add() {
    setAdding(true);
    setError(null);
    const names = draft.filter((_, i) => chosen.has(i)).map((d) => d.name);
    const r = await addDraftStops(names, version, (change) =>
      apiCall<{ version: number }>(
        `/api/v1/trips/${tripId}/itinerary`,
        "POST",
        change,
      ),
    );
    setAdding(false);
    if (r.added) {
      setDraft((d) => d.filter((_, i) => !chosen.has(i)));
      setChosen(new Set());
      setDone(
        `Added ${r.added} ${r.added === 1 ? "stop" : "stops"} at the end of the route. Use the arrows to reorder.`,
      );
      router.refresh();
    }
    if (r.error)
      setError(
        r.added ? `Added ${r.added} of ${names.length}. ${r.error}` : r.error,
      );
  }

  return (
    <section className="space-y-3" aria-labelledby="ideas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="ideas" className="font-semibold text-text">
            Travel ideas
          </h3>
          <p className="text-sm text-text-secondary">
            AI suggestions and a draft route from Google Gemini, based only on
            the places and dates. Check details before you rely on them.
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
      {done && (
        <p role="status" className="text-sm font-medium text-text">
          {done}
        </p>
      )}
      {draft.length > 0 && (
        <fieldset className="space-y-2 rounded-lg border border-dashed border-accent p-3">
          <legend className="px-1 font-medium text-text">
            Draft route — not saved
          </legend>
          <p className="text-sm text-text-secondary">
            {canEdit
              ? "Tick the stops you want, then add them. Nothing changes until you do."
              : "Only current members can add stops while the trip is open."}
          </p>
          <ul className="space-y-2">
            {draft.map((d, i) => (
              <li key={`${d.name}-${i}`}>
                <label className="flex gap-3 rounded-md p-1">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 accent-[#16a394]"
                    checked={chosen.has(i)}
                    disabled={!canEdit || adding}
                    onChange={(e) =>
                      setChosen((c) => {
                        const n = new Set(c);
                        if (e.target.checked) n.add(i);
                        else n.delete(i);
                        return n;
                      })
                    }
                  />
                  <span className="min-w-0">
                    <span className="font-medium text-text">{d.name}</span>
                    {d.why && (
                      <span className="block text-sm text-text">{d.why}</span>
                    )}
                    {d.estimate && (
                      <span className="mt-1 inline-block rounded-full border border-border px-2 py-0.5 text-xs text-text-secondary">
                        Estimate — not a record: {d.estimate}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {canEdit && (
            <button
              type="button"
              className={buttonPrimary}
              onClick={add}
              disabled={chosen.size === 0 || adding}
              aria-busy={adding}
            >
              <Plus className="size-4" aria-hidden="true" />
              {adding
                ? "Adding…"
                : `Add selected stops${chosen.size ? ` (${chosen.size})` : ""}`}
            </button>
          )}
        </fieldset>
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
