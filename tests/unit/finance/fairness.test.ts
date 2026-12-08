import { describe, expect, it } from "vitest";
import { explainShares } from "../../../lib/finance/fairness";

const at = (day: number, hour = 12) => Date.UTC(2026, 0, day, hour);
const iso = (day: number, hour = 12) => new Date(at(day, hour)).toISOString();
const expense = (
  id: string,
  day: number,
  people: string[],
  status: "actual" | "planned" = "actual",
) => ({
  id,
  status,
  amount: people.length * 100,
  payerId: people[0],
  occurredAt: iso(day),
  allocations: people.map((userId) => ({ userId, amount: 100 })),
});

describe("explainShares", () => {
  const periods = [
    { userId: "a", joinedAt: at(1, 0), leftAt: null },
    { userId: "b", joinedAt: at(1, 0), leftAt: at(3, 0) }, // leaves early
    { userId: "c", joinedAt: at(2, 0), leftAt: null }, // joins late
  ];

  it("says who shares what, and why the rest is not theirs", () => {
    const stories = explainShares(
      [
        expense("day1", 1, ["a", "b"]),
        expense("day2", 2, ["a", "b", "c"]),
        expense("day2-snack", 2, ["a", "c"]), // b was there but left out
        expense("day4", 4, ["a", "c"]),
        expense("planned", 5, ["a", "c"], "planned"), // not a paid expense
      ],
      periods,
    );
    expect(stories).toEqual([
      { userId: "a", shared: 4, leftOut: [] },
      {
        userId: "b",
        shared: 2,
        leftOut: [
          { expenseId: "day2-snack", amount: 200, reason: "not_included" },
          { expenseId: "day4", amount: 200, reason: "after_leave" },
        ],
      },
      {
        userId: "c",
        shared: 3,
        leftOut: [{ expenseId: "day1", amount: 200, reason: "before_join" }],
      },
    ]);
  });

  it("counts a gap between two membership periods as after leaving", () => {
    const [story] = explainShares(
      [expense("away", 3, ["a"])],
      [
        { userId: "z", joinedAt: at(1, 0), leftAt: at(2, 0) },
        { userId: "z", joinedAt: at(4, 0), leftAt: null },
      ],
    );
    expect(story.leftOut[0].reason).toBe("after_leave");
  });
});
