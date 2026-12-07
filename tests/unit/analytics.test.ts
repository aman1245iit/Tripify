import { describe, expect, it } from "vitest";
import { toCsv } from "../../lib/csv";
import {
  tripAnalytics,
  type AnalyticsExpense,
} from "../../lib/finance/analytics";
import { splitEqual } from "../../lib/finance/split";

const e = (
  o: Partial<AnalyticsExpense> & Pick<AnalyticsExpense, "amount" | "payerId">,
): AnalyticsExpense => ({
  id: crypto.randomUUID(),
  status: "actual",
  category: "food",
  occurredAt: "2026-01-01T12:00:00Z",
  allocations: splitEqual(o.amount, ["a", "b"]),
  ...o,
});

describe("tripAnalytics", () => {
  const a = tripAnalytics([
    e({ amount: 1000, payerId: "a", category: "stay" }),
    e({ amount: 300, payerId: "b", occurredAt: "2026-01-03T23:30:00+05:30" }), // = Jan 3 18:00 UTC
    e({
      amount: 200,
      payerId: "b",
      category: "food",
      occurredAt: "2026-01-03T20:00:00+05:30",
    }), // Jan 3 UTC
    e({ amount: 999, payerId: "a", status: "planned" }),
    e({ amount: 888, payerId: "a", status: "cancelled" }),
  ]);

  it("counts only paid expenses", () => {
    expect(a.total).toBe(1500);
    expect(a.count).toBe(3);
  });
  it("groups by category, largest first", () => {
    expect(a.byCategory).toEqual([
      { category: "stay", amount: 1000 },
      { category: "food", amount: 500 },
    ]);
  });
  it("fills every day from first to last (UTC days)", () => {
    expect(a.byDay).toEqual([
      { day: "2026-01-01", amount: 1000 },
      { day: "2026-01-02", amount: 0 },
      { day: "2026-01-03", amount: 500 },
    ]);
  });
  it("paid vs share per person adds up to the total", () => {
    expect(a.perPerson).toEqual([
      { userId: "a", paid: 1000, share: 750 },
      { userId: "b", paid: 500, share: 750 },
    ]);
    expect(a.perPerson.reduce((s, p) => s + p.share, 0)).toBe(a.total);
    expect(a.perPerson.reduce((s, p) => s + p.paid, 0)).toBe(a.total);
  });
  it("handles no expenses", () => {
    expect(tripAnalytics([])).toEqual({
      total: 0,
      count: 0,
      byCategory: [],
      byDay: [],
      perPerson: [],
    });
  });
});

describe("toCsv", () => {
  it("quotes and neutralises formulas", () => {
    expect(
      toCsv([
        ["a", "b,c", 'say "hi"', null, 12.5],
        ["=SUM(A1)", "+1", "-2", "@x", "line\nbreak"],
      ]),
    ).toBe(
      `a,"b,c","say ""hi""",,12.5\r\n'=SUM(A1),'+1,'-2,'@x,"line\nbreak"\r\n`,
    );
  });
});
