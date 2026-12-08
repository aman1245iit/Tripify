import { describe, expect, it, vi } from "vitest";
import {
  addDraftStops,
  DRAFT_EVENT,
  latestDraft,
  publishDraft,
} from "../../lib/draft-stops";
import type { ItineraryChange } from "../../lib/validation/itinerary";
import { suggestionsSchema } from "../../lib/validation/suggestions";

const fakeApi = (routeVersion: number) => {
  const sent: ItineraryChange[] = [];
  const send = async (c: ItineraryChange) => {
    sent.push(c);
    if (c.version !== routeVersion)
      return { ok: false as const, message: "Someone else changed this." };
    return { ok: true as const, data: { version: ++routeVersion } };
  };
  return { sent, send };
};

describe("addDraftStops", () => {
  it("sends nothing until stops are chosen", async () => {
    const api = fakeApi(3);
    expect(await addDraftStops([], 3, api.send)).toEqual({ added: 0 });
    expect(api.sent).toEqual([]);
  });

  it("appends each stop with the version the previous add returned", async () => {
    const api = fakeApi(3);
    expect(await addDraftStops(["Pushkar", "Ajmer"], 3, api.send)).toEqual({
      added: 2,
    });
    expect(api.sent).toEqual([
      { op: "add", version: 3, stop: { name: "Pushkar" } },
      { op: "add", version: 4, stop: { name: "Ajmer" } },
    ]);
  });

  it("stops at a stale version (409) without adding anything", async () => {
    const api = fakeApi(5);
    const r = await addDraftStops(["Pushkar", "Ajmer"], 3, api.send);
    expect(r).toEqual({ added: 0, error: "Someone else changed this." });
    expect(api.sent).toHaveLength(1);
  });
});

describe("draft in AI output (untrusted)", () => {
  it("keeps valid stops and drops bad fields", () => {
    const out = suggestionsSchema.parse({
      suggestions: [],
      draft: [{ name: " Pushkar, Rajasthan ", why: "Lake town", estimate: 42 }],
    });
    expect(out.draft).toEqual([
      { name: "Pushkar, Rajasthan", why: "Lake town", estimate: undefined },
    ]);
  });

  it("falls back to no draft when it is missing or malformed", () => {
    expect(suggestionsSchema.parse({ suggestions: [] }).draft).toEqual([]);
    expect(suggestionsSchema.parse({ draft: [{ name: "" }] }).draft).toEqual(
      [],
    );
    expect(suggestionsSchema.parse({ draft: "nope" }).draft).toEqual([]);
  });

  it("drops only the bad items and keeps at most 6", () => {
    expect(
      suggestionsSchema.parse({ draft: [{ name: "" }, { name: "Pushkar" }] })
        .draft,
    ).toEqual([{ name: "Pushkar" }]);
    expect(
      suggestionsSchema.parse({ draft: Array(7).fill({ name: "X" }) }).draft,
    ).toHaveLength(6);
  });
});

describe("publishDraft", () => {
  it("announces the draft and remembers it for a map that mounts later", () => {
    const target = new EventTarget();
    vi.stubGlobal("window", target);
    const seen: unknown[] = [];
    target.addEventListener(DRAFT_EVENT, (e) =>
      seen.push((e as CustomEvent).detail),
    );
    publishDraft(["Pushkar", "Bundi"]);
    vi.unstubAllGlobals();
    expect(seen).toEqual([["Pushkar", "Bundi"]]);
    expect(latestDraft()).toEqual(["Pushkar", "Bundi"]);
  });
});
