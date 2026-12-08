"use client";

import { Plus, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  buttonPrimary,
  buttonSecondary,
  errorText,
  inputClass,
  labelClass,
} from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";
import { addDraftStops, publishDraft } from "@/lib/draft-stops";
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
  const [question, setQuestion] = useState("");
  // Questions asked so far in this conversation, oldest first (the assistant gets the last 3).
  const [asked, setAsked] = useState<string[]>([]);

  // Show the unsaved draft on the route map as a dashed line (proposal §4E step 4).
  useEffect(() => {
    publishDraft(draft.map((d) => d.name));
    return () => publishDraft([]);
  }, [draft]);

  // `q`: a follow-up question; without one, fresh ideas. Ideas already on screen go along so the
  // assistant doesn't repeat them, plus the visitor's own date for "day 3 of 8".
  async function ask(q?: string) {
    setPending(true);
    setError(null);
    setDone(null);
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const r = await apiCall<{ suggestions: Suggestion[]; draft?: DraftStop[] }>(
      `/api/v1/trips/${tripId}/suggestions`,
      "POST",
      {
        today,
        ...(q ? { question: q, history: asked.slice(-3) } : {}),
        previous: (items ?? []).map((s) => s.title.slice(0, 100)).slice(0, 12),
      },
    );
    setPending(false);
    if (!r.ok) return setError(r.message);
    setItems(r.data.suggestions);
    setDraft(r.data.draft ?? []);
    setChosen(new Set());
    // Fresh ideas start a new conversation; a follow-up continues it.
    setAsked((a) => (q ? [...a, q] : []));
    if (q) setQuestion("");
  }

  async function add() {
    setAdding(true);
    setError(null);
    setDone(null);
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
            AI suggestions and a draft route from Google Gemini, based on the
            places, dates, group size and spending totals (never names). Check
            details before you rely on them.
          </p>
        </div>
        <button
          type="button"
          className={buttonSecondary}
          onClick={() => ask()}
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
          {asked.length > 0 && (
            <p className="mb-2 text-sm text-text-secondary">
              {asked.length > 1 ? "Your questions: " : "You asked: "}
              <span className="text-text">{asked.join(" → ")}</span>
            </p>
          )}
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
      {items && (
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim()) void ask(question.trim());
          }}
        >
          <div className="flex-1 space-y-1.5">
            <label htmlFor="ideas-question" className={labelClass}>
              Ask a follow-up
            </label>
            <input
              id="ideas-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={300}
              placeholder="e.g. Cheaper places to stay in Jaipur?"
              aria-describedby="ideas-question-hint"
              className={inputClass}
            />
            <p id="ideas-question-hint" className="text-xs text-text-secondary">
              Uses one of today&apos;s 10 requests. Don&apos;t include personal
              details.
            </p>
          </div>
          <button
            type="submit"
            className={`${buttonSecondary} sm:mb-6`}
            disabled={pending || !question.trim()}
            aria-busy={pending}
          >
            {pending ? "Thinking…" : "Ask"}
          </button>
        </form>
      )}
    </section>
  );
}
