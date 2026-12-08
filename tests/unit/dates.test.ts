import { describe, expect, it } from "vitest";
import { tripPhase } from "@/lib/dates";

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
