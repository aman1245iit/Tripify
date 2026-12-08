import { describe, expect, it } from "vitest";
import { assistantToday, spendingSummary } from "@/lib/assistant-context";

const row = (
  category: "stay" | "food" | "transport" | "activities" | "shopping" | "other",
  base_amount: number,
  status: "planned" | "actual" = "actual",
  cancelled_at: string | null = null,
) => ({ category, base_amount, status, cancelled_at });

describe("spendingSummary", () => {
  it("says so when nothing is spent or planned", () => {
    expect(spendingSummary([], "INR", 3)).toBe("Nothing spent or planned yet.");
    expect(
      spendingSummary([row("food", 500, "actual", "2026-01-01")], "INR", 3),
    ).toBe("Nothing spent or planned yet.");
  });

  it("lists the top three categories, largest first, ties by name", () => {
    const s = spendingSummary(
      [
        row("food", 1000),
        row("stay", 5000),
        row("transport", 1000),
        row("other", 100),
      ],
      "INR",
      2,
    );
    expect(s).toBe(
      "Paid so far: ₹71.00 (Stay ₹50.00, Food ₹10.00, Transport ₹10.00), about ₹35.50 per traveller.",
    );
  });

  it("keeps planned spending separate and skips the average with no travellers", () => {
    expect(
      spendingSummary(
        [row("stay", 10000, "planned"), row("food", 2000)],
        "JPY",
        0,
      ),
    ).toBe(
      "Paid so far: JP¥2,000 (Food JP¥2,000). Planned, not yet paid: JP¥10,000.",
    );
    expect(spendingSummary([row("stay", 10000, "planned")], "INR", 2)).toBe(
      "Planned, not yet paid: ₹100.00.",
    );
  });
});

describe("assistantToday", () => {
  const now = Date.parse("2026-03-03T20:00:00Z");

  it("accepts the visitor's date within a day of UTC (time zones)", () => {
    expect(assistantToday("2026-03-04", now)).toBe("2026-03-04");
    expect(assistantToday("2026-03-02", now)).toBe("2026-03-02");
  });

  it("falls back to the UTC date when missing or implausible", () => {
    expect(assistantToday(undefined, now)).toBe("2026-03-03");
    expect(assistantToday("2026-03-06", now)).toBe("2026-03-03");
  });
});
