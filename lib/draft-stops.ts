import type { ApiResult } from "@/lib/api-client";
import type { ItineraryChange } from "@/lib/validation/itinerary";

/** Window event carrying the current AI draft's stop names (string[]) to the route map. */
export const DRAFT_EVENT = "tripify:draft";

// Last draft sent, so a map that mounts later (e.g. after a trip's first stops) still shows it.
let latest: string[] = [];
export const latestDraft = () => latest;

/** Browser only: hand the current draft's stop names to the route map. */
export function publishDraft(names: string[]) {
  latest = names;
  window.dispatchEvent(new CustomEvent(DRAFT_EVENT, { detail: names }));
}

/**
 * Add the chosen draft stops at the end of the route, one version-checked change at a time
 * (the existing itinerary API). Stops at the first refusal, e.g. 409 when the route changed since
 * the page loaded, and reports how many were added.
 */
export async function addDraftStops(
  names: string[],
  version: number,
  send: (change: ItineraryChange) => Promise<ApiResult<{ version: number }>>,
): Promise<{ added: number; error?: string }> {
  let added = 0;
  for (const name of names) {
    const r = await send({ op: "add", version, stop: { name } });
    if (!r.ok) return { added, error: r.message };
    version = r.data.version;
    added++;
  }
  return { added };
}
