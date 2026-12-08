import { describe, expect, it } from "vitest";
import { currencyOptions } from "@/lib/currencies";
import {
  formatDay,
  formatDuration,
  toLocalInput,
  tripPhase,
} from "@/lib/dates";

describe("tripPhase", () => {
  const phase = (today: string) => tripPhase("2026-03-01", "2026-03-08", today);

  it("counts down before the trip", () => {
    expect(phase("2026-02-24")).toBe("the trip starts in 5 days");
    expect(phase("2026-02-28")).toBe("the trip starts in 1 day");
  });

  it("numbers the days during the trip, first and last day included", () => {
    expect(phase("2026-03-01")).toBe("the trip is under way, day 1 of 8");
    expect(phase("2026-03-08")).toBe("the trip is under way, day 8 of 8");
  });

  it("says when the trip is over", () => {
    expect(phase("2026-03-09")).toBe("the trip has ended");
  });

  it("handles a one-day trip and month boundaries", () => {
    expect(tripPhase("2026-03-01", "2026-03-01", "2026-03-01")).toBe(
      "the trip is under way, day 1 of 1",
    );
    expect(tripPhase("2026-03-01", "2026-03-08", "2026-01-31")).toBe(
      "the trip starts in 29 days",
    );
  });
});

describe("formatDay", () => {
  it("formats a calendar day in UTC, so it never shifts by time zone", () => {
    expect(formatDay("2026-01-04")).toBe("4 Jan 2026");
  });
});

describe("formatDuration", () => {
  it.each([
    ["2026-01-01T10:00:00Z", "2026-01-01T10:45:00Z", "45 min"],
    ["2026-01-01T10:00:00Z", "2026-01-01T12:30:00Z", "2 h 30 min"],
    ["2026-01-01T10:00:00Z", "2026-01-01T13:00:00Z", "3 h"],
    ["2026-01-01T10:00:00Z", "2026-01-02T13:20:00Z", "1 day 3 h"],
    ["2026-01-01T10:00:00Z", "2026-01-03T10:00:00Z", "2 days"],
  ])("%s to %s is %s", (from, to, expected) => {
    expect(formatDuration(from, to)).toBe(expected);
  });
});

describe("toLocalInput", () => {
  it("round-trips through the local time zone at minute precision", () => {
    const iso = "2026-03-04T05:06:00.000Z";
    expect(toLocalInput(iso)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(new Date(toLocalInput(iso)).toISOString()).toBe(iso);
  });
});

describe("currencyOptions", () => {
  it("lists ISO currencies with English names", () => {
    const options = currencyOptions();
    expect(options).toContainEqual({ code: "INR", name: "Indian Rupee" });
    expect(new Set(options.map((o) => o.code)).size).toBe(options.length);
  });
});
