import { describe, expect, it } from "vitest";
import { formatDuration } from "../../lib/dates";
import { itineraryChangeSchema } from "../../lib/validation/itinerary";

const ID = "a0000000-0000-4000-8000-000000000000";
const ok = (x: unknown) => itineraryChangeSchema.safeParse(x).success;

describe("itinerary changes", () => {
  it("accepts each kind of change", () => {
    expect(ok({ op: "add", version: 0, stop: { name: "Jaipur" } })).toBe(true);
    expect(
      ok({
        op: "add",
        version: 3,
        position: 1,
        stop: {
          name: "Ajmer",
          arrival_at: "2026-01-02T10:00:00+05:30",
          departure_at: "",
        },
      }),
    ).toBe(true);
    expect(
      ok({
        op: "update",
        version: 1,
        stop_id: ID,
        stop: { name: "Jaipur", notes: "Fort" },
      }),
    ).toBe(true);
    expect(ok({ op: "remove", version: 1, stop_id: ID })).toBe(true);
    expect(ok({ op: "move", version: 1, stop_id: ID, position: 0 })).toBe(true);
    expect(
      ok({ op: "segment", version: 1, segment_id: ID, mode: "train" }),
    ).toBe(true);
    expect(ok({ op: "segment", version: 1, segment_id: ID, mode: "" })).toBe(
      true,
    );
  });

  it("rejects bad input", () => {
    for (const x of [
      { op: "add", version: 0, stop: { name: " " } },
      { op: "add", version: -1, stop: { name: "x" } },
      {
        op: "add",
        version: 0,
        stop: {
          name: "x",
          arrival_at: "2026-01-03T10:00:00Z",
          departure_at: "2026-01-02T10:00:00Z",
        },
      },
      { op: "add", version: 0, stop: { name: "x", trip_id: ID } },
      { op: "move", version: 1, stop_id: ID, position: -1 },
      { op: "segment", version: 1, segment_id: ID, mode: "boat" },
      { op: "delete", version: 1, stop_id: ID },
      { op: "remove", version: 1, stop_id: "not-a-uuid" },
    ]) {
      expect(ok(x), JSON.stringify(x)).toBe(false);
    }
  });
});

describe("formatDuration", () => {
  const t = (h: number, m = 0) =>
    new Date(Date.UTC(2026, 0, 1, h, m)).toISOString();
  it("formats stays", () => {
    expect(formatDuration(t(10), t(10, 45))).toBe("45 min");
    expect(formatDuration(t(10), t(12, 30))).toBe("2 h 30 min");
    expect(formatDuration(t(10), t(12))).toBe("2 h");
    expect(
      formatDuration(t(0), new Date(Date.UTC(2026, 0, 2, 3, 20)).toISOString()),
    ).toBe("1 day 3 h");
    expect(
      formatDuration(t(0), new Date(Date.UTC(2026, 0, 3)).toISOString()),
    ).toBe("2 days");
  });
});
