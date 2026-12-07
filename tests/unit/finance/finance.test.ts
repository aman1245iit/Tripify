import { describe, expect, it } from "vitest";
import { formatMinor, minorDigits, toMinor } from "../../../lib/finance/money";
import { checkExactSplit, splitEqual } from "../../../lib/finance/split";
import {
  defaultParticipants,
  isEligible,
  type MembershipPeriod,
} from "../../../lib/finance/eligibility";
import {
  computeBalances,
  type LedgerExpense,
} from "../../../lib/finance/balances";
import { suggestTransfers } from "../../../lib/finance/settle";

const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);
const day = (n: number, hour = 12) => Date.UTC(2026, 0, n, hour); // Rajasthan trip: Day n = Jan n, UTC

describe("money", () => {
  it("knows currency precision", () => {
    expect(minorDigits("INR")).toBe(2);
    expect(minorDigits("JPY")).toBe(0);
    expect(minorDigits("KWD")).toBe(3);
  });

  it("parses decimal strings without float error", () => {
    expect(toMinor("0.1", "INR") + toMinor("0.2", "INR")).toBe(30);
    expect(toMinor("1250.5", "INR")).toBe(125050);
    expect(toMinor("500", "JPY")).toBe(500);
    expect(toMinor("1.234", "KWD")).toBe(1234);
  });

  it("rejects bad input and too many decimals", () => {
    for (const bad of ["", "abc", "-5", "1e3", "1.2.3"])
      expect(() => toMinor(bad, "INR")).toThrow();
    expect(() => toMinor("1.234", "INR")).toThrow(/2 decimal/);
    expect(() => toMinor("1.5", "JPY")).toThrow();
    expect(() => toMinor("99999999999999999", "INR")).toThrow();
  });

  it("formats exactly with the currency shown", () => {
    expect(formatMinor(125050, "INR")).toBe("₹1,250.50");
    expect(formatMinor(-5, "INR")).toBe("-₹0.05");
    expect(formatMinor(500, "JPY", "en-US")).toBe("¥500");
  });
});

describe("equal split", () => {
  it("divides exactly when possible", () => {
    expect(splitEqual(30000, ["c", "a", "b"])).toEqual([
      { userId: "a", amount: 10000 },
      { userId: "b", amount: 10000 },
      { userId: "c", amount: 10000 },
    ]);
  });

  it("gives the remainder one unit each by sorted user ID, deterministically", () => {
    const r = splitEqual(10000, ["c", "b", "a"]); // ₹100.00 / 3
    expect(r).toEqual([
      { userId: "a", amount: 3334 },
      { userId: "b", amount: 3333 },
      { userId: "c", amount: 3333 },
    ]);
    expect(splitEqual(10000, ["a", "b", "c"])).toEqual(r);
    expect(sum(splitEqual(10001, ["a", "b", "c", "d"]))).toBe(10001);
  });

  it("always reconciles to the total", () => {
    for (let total = 1; total < 500; total += 7) {
      for (let n = 1; n <= 7; n++) {
        const ids = Array.from({ length: n }, (_, i) => `u${i}`);
        expect(sum(splitEqual(total, ids))).toBe(total);
      }
    }
  });

  it("rejects no participants, zero, and fractional totals", () => {
    expect(() => splitEqual(100, [])).toThrow();
    expect(() => splitEqual(0, ["a"])).toThrow();
    expect(() => splitEqual(10.5, ["a"])).toThrow();
  });
});

describe("exact split", () => {
  it("accepts allocations that sum to the total", () => {
    expect(
      checkExactSplit(1000, [
        { userId: "a", amount: 700 },
        { userId: "b", amount: 300 },
      ]),
    ).toEqual({ ok: true });
  });

  it("reports missing and excess amounts", () => {
    expect(checkExactSplit(1000, [{ userId: "a", amount: 600 }])).toEqual({
      ok: false,
      reason: "mismatch",
      difference: 400,
    });
    expect(checkExactSplit(1000, [{ userId: "a", amount: 1100 }])).toEqual({
      ok: false,
      reason: "mismatch",
      difference: -100,
    });
  });

  it("rejects duplicates, negatives, fractions and empty sets", () => {
    expect(
      checkExactSplit(10, [
        { userId: "a", amount: 5 },
        { userId: "a", amount: 5 },
      ]).ok,
    ).toBe(false);
    expect(
      checkExactSplit(10, [
        { userId: "a", amount: 15 },
        { userId: "b", amount: -5 },
      ]).ok,
    ).toBe(false);
    expect(
      checkExactSplit(10, [
        { userId: "a", amount: 9.5 },
        { userId: "b", amount: 0.5 },
      ]).ok,
    ).toBe(false);
    expect(checkExactSplit(10, []).ok).toBe(false);
  });
});

describe("membership eligibility", () => {
  const periods: MembershipPeriod[] = [
    { userId: "aman", joinedAt: day(1, 0), leftAt: null },
    { userId: "ravi", joinedAt: day(1, 0), leftAt: day(5, 0) }, // leaves early
    { userId: "neha", joinedAt: day(4, 0), leftAt: null }, // joins on Day 4
    { userId: "kiran", joinedAt: day(1, 0), leftAt: day(2, 0) }, // leaves, then rejoins
    { userId: "kiran", joinedAt: day(4, 0), leftAt: null },
  ];

  it("joined before expense: eligible; joined after: excluded", () => {
    expect(isEligible(periods, "aman", day(2))).toBe(true);
    expect(isEligible(periods, "neha", day(2))).toBe(false);
  });

  it("left before expense: excluded; left after: eligible", () => {
    expect(isEligible(periods, "ravi", day(6))).toBe(false);
    expect(isEligible(periods, "ravi", day(3))).toBe(true);
  });

  it("join time is inclusive, leave time exclusive", () => {
    expect(isEligible(periods, "neha", day(4, 0))).toBe(true);
    expect(isEligible(periods, "neha", day(4, 0) - 1)).toBe(false);
    expect(isEligible(periods, "ravi", day(5, 0))).toBe(false);
    expect(isEligible(periods, "ravi", day(5, 0) - 1)).toBe(true);
  });

  it("rejoining only counts the applicable period", () => {
    expect(isEligible(periods, "kiran", day(1))).toBe(true);
    expect(isEligible(periods, "kiran", day(3))).toBe(false);
    expect(isEligible(periods, "kiran", day(5))).toBe(true);
  });

  it("Rajasthan: Neha (joins Day 4) is not in Day 2 dinner or the Jaipur hotel by default", () => {
    const dinnerDay2 = defaultParticipants(periods, day(2, 20));
    const jaipurHotel = defaultParticipants(periods, day(3, 14));
    expect(dinnerDay2).toEqual(["aman", "ravi"]);
    expect(jaipurHotel).toEqual(["aman", "ravi"]);
    expect(splitEqual(450000, jaipurHotel).map((a) => a.userId)).not.toContain(
      "neha",
    );
    expect(defaultParticipants(periods, day(4, 20))).toContain("neha");
  });
});

describe("balances", () => {
  const exp = (
    e: Partial<LedgerExpense> &
      Pick<LedgerExpense, "amount" | "payerId" | "allocations">,
  ): LedgerExpense => ({
    id: "e",
    status: "actual",
    ...e,
  });

  it("payer as participant", () => {
    const b = computeBalances([
      exp({
        amount: 900,
        payerId: "a",
        allocations: splitEqual(900, ["a", "b", "c"]),
      }),
    ]);
    expect(b).toEqual([
      { userId: "a", paid: 900, consumed: 300, net: 600 },
      { userId: "b", paid: 0, consumed: 300, net: -300 },
      { userId: "c", paid: 0, consumed: 300, net: -300 },
    ]);
  });

  it("payer not a participant", () => {
    const b = computeBalances([
      exp({
        amount: 600,
        payerId: "a",
        allocations: splitEqual(600, ["b", "c"]),
      }),
    ]);
    expect(b.find((x) => x.userId === "a")).toEqual({
      userId: "a",
      paid: 600,
      consumed: 0,
      net: 600,
    });
  });

  it("planned and cancelled expenses do not affect balances", () => {
    const allocations = splitEqual(500, ["a", "b"]);
    expect(
      computeBalances([
        exp({ status: "planned", amount: 500, payerId: "a", allocations }),
        exp({ status: "cancelled", amount: 500, payerId: "a", allocations }),
      ]),
    ).toEqual([]);
  });

  it("rejects allocations that do not reconcile", () => {
    expect(() =>
      computeBalances([
        exp({
          amount: 500,
          payerId: "a",
          allocations: [{ userId: "a", amount: 499 }],
        }),
      ]),
    ).toThrow(/reconcile/);
  });

  it("net balances always sum to zero", () => {
    const b = computeBalances([
      exp({
        amount: 10000,
        payerId: "a",
        allocations: splitEqual(10000, ["a", "b", "c"]),
      }),
      exp({
        amount: 777,
        payerId: "b",
        allocations: splitEqual(777, ["c", "d"]),
      }),
      exp({
        amount: 1234,
        payerId: "d",
        allocations: [
          { userId: "a", amount: 1000 },
          { userId: "d", amount: 234 },
        ],
      }),
    ]);
    expect(b.reduce((s, x) => s + x.net, 0)).toBe(0);
  });
});

describe("settlement", () => {
  const apply = (
    nets: Record<string, number>,
    transfers: { from: string; to: string; amount: number }[],
  ) => {
    const out = { ...nets };
    for (const t of transfers) {
      out[t.from] += t.amount;
      out[t.to] -= t.amount;
    }
    return out;
  };
  const bal = (nets: Record<string, number>) =>
    Object.entries(nets).map(([userId, net]) => ({
      userId,
      paid: 0,
      consumed: 0,
      net,
    }));

  it("settles everyone to zero and conserves totals", () => {
    const nets = { a: 600, b: -300, c: -200, d: -100 };
    const t = suggestTransfers(bal(nets));
    expect(Object.values(apply(nets, t)).every((v) => v === 0)).toBe(true);
    expect(t.length).toBeLessThanOrEqual(3);
    expect(t.every((x) => x.amount > 0)).toBe(true);
  });

  it("simplifies circular debt to nothing", () => {
    // a owes b 100, b owes c 100, c owes a 100 -> all nets are zero
    const b = computeBalances([
      {
        id: "1",
        status: "actual",
        amount: 100,
        payerId: "b",
        allocations: [{ userId: "a", amount: 100 }],
      },
      {
        id: "2",
        status: "actual",
        amount: 100,
        payerId: "c",
        allocations: [{ userId: "b", amount: 100 }],
      },
      {
        id: "3",
        status: "actual",
        amount: 100,
        payerId: "a",
        allocations: [{ userId: "c", amount: 100 }],
      },
    ]);
    expect(suggestTransfers(b)).toEqual([]);
  });

  it("is deterministic regardless of input order", () => {
    const nets = { a: 500, b: 500, c: -500, d: -500 };
    const t1 = suggestTransfers(bal(nets));
    const t2 = suggestTransfers(bal(nets).reverse());
    expect(t1).toEqual(t2);
    expect(t1).toEqual([
      { from: "c", to: "a", amount: 500 },
      { from: "d", to: "b", amount: 500 },
    ]);
  });

  it("rejects balances that do not sum to zero", () => {
    expect(() => suggestTransfers(bal({ a: 100, b: -99 }))).toThrow();
  });
});
