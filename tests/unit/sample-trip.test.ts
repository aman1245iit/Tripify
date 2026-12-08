import { describe, expect, it } from "vitest";
import {
  SAMPLE_EXPENSES,
  sampleAnalytics,
  sampleBalances,
  sampleByDay,
  sampleTransfers,
} from "../../lib/sample-trip";

const ids = (id: string) =>
  SAMPLE_EXPENSES.find((e) => e.id === id)!.allocations.map((a) => a.userId);

describe("Rajasthan sample scenario (PRD §12)", () => {
  it("does not charge Neha for the Day 2 dinner or the Jaipur hotel", () => {
    expect(ids("hotel")).toEqual(["aman", "karan", "riya"]);
    expect(ids("dinner")).toEqual(["aman", "karan", "riya"]);
    expect(ids("scooter")).toEqual(["aman", "karan", "neha", "riya"]);
  });

  it("balances and settlement", () => {
    const net = Object.fromEntries(
      sampleBalances.map((b) => [b.userId, b.net]),
    );
    expect(net).toEqual({
      aman: 490_000,
      karan: -290_000,
      neha: -30_000,
      riya: -170_000,
    });
    expect(sampleTransfers).toEqual([
      { from: "karan", to: "aman", amount: 290_000 },
      { from: "riya", to: "aman", amount: 170_000 },
      { from: "neha", to: "aman", amount: 30_000 },
    ]);
  });

  it("analytics totals", () => {
    expect(sampleAnalytics.total).toBe(1_260_000);
    expect(sampleByDay.map((d) => d.amount)).toEqual([
      900_000, 240_000, 0, 120_000, 0, 0,
    ]);
  });
});
