import { describe, expect, it } from "vitest";
import { tripSummary } from "../../lib/trip-summary";

const balance = (userId: string, net: number) => ({
  userId,
  paid: 0,
  consumed: 0,
  sent: 0,
  received: 0,
  net,
});

describe("tripSummary", () => {
  const periods = [
    { user_id: "me", joined_at: "2026-01-01T00:00:00Z", left_at: null },
    { user_id: "early", joined_at: "2026-01-01T00:30:00Z", left_at: null }, // within the hour: on time
    { user_id: "late", joined_at: "2026-01-03T09:00:00Z", left_at: null },
    {
      user_id: "gone",
      joined_at: "2026-01-01T00:00:00Z",
      left_at: "2026-01-04T08:00:00Z",
    },
    // Left, then came back: still on the trip, not "left early".
    {
      user_id: "back",
      joined_at: "2026-01-01T00:00:00Z",
      left_at: "2026-01-02T00:00:00Z",
    },
    { user_id: "back", joined_at: "2026-01-03T00:00:00Z", left_at: null },
  ];
  const expenses = [
    { status: "actual" as const, cancelled_at: null, base_amount: 1000 },
    { status: "actual" as const, cancelled_at: null, base_amount: 500 },
    { status: "planned" as const, cancelled_at: null, base_amount: 9000 },
    {
      status: "actual" as const,
      cancelled_at: "2026-01-02T00:00:00Z",
      base_amount: 7000,
    },
  ];

  it("totals paid expenses only and counts who came and went", () => {
    expect(tripSummary(periods, expenses, [balance("me", 250)], "me")).toEqual({
      position: 250,
      total: 1500,
      paidCount: 2,
      activeCount: 4,
      lateCount: 1,
      leftCount: 1,
    });
  });

  it("treats someone with no balance yet as settled", () => {
    expect(tripSummary(periods, [], [], "me").position).toBe(0);
  });
});
