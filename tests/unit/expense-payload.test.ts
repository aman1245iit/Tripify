import { describe, expect, it } from "vitest";
import { buildExpensePayload } from "../../lib/expense-payload";
import {
  createExpenseSchema,
  expenseInputSchema,
  type ExpenseInput,
} from "../../lib/validation/expense";

const A = "a0000000-0000-4000-8000-000000000000";
const B = "b0000000-0000-4000-8000-000000000000";
const C = "c0000000-0000-4000-8000-000000000000";
const T = "2026-01-03T12:00:00Z";
const periods = [
  { userId: A, joinedAt: Date.parse("2026-01-01T00:00:00Z"), leftAt: null },
  { userId: B, joinedAt: Date.parse("2026-01-01T00:00:00Z"), leftAt: null },
  // C left on Jan 2
  {
    userId: C,
    joinedAt: Date.parse("2026-01-01T00:00:00Z"),
    leftAt: Date.parse("2026-01-02T00:00:00Z"),
  },
];

const input = (o: Partial<ExpenseInput> = {}): ExpenseInput =>
  expenseInputSchema.parse({
    title: "Dinner",
    category: "food",
    occurred_at: T,
    payer_id: A,
    amount: "1000",
    currency: "INR",
    split_method: "equal",
    status: "actual",
    participants: [{ user_id: A }, { user_id: B }, { user_id: C }],
    ...o,
  });

describe("buildExpensePayload", () => {
  it("splits equally in the base currency with no rate", () => {
    const r = buildExpensePayload(input(), "INR", periods);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.payload.amount).toBe(100000);
    expect(r.payload.base_amount).toBe(100000);
    expect(r.payload.fx_rate).toBeNull();
    expect(r.payload.allocations.map((a) => a.amount)).toEqual([
      33334, 33333, 33333,
    ]);
    expect(r.payload.allocations.map((a) => a.base_amount)).toEqual([
      33334, 33333, 33333,
    ]);
    // C had left by then: marked as an override (only an Admin may save this)
    expect(r.payload.allocations.map((a) => a.override)).toEqual([
      false,
      false,
      true,
    ]);
    expect(r.payload.payer_override).toBe(false);
  });

  it("converts once and splits the converted total (equal)", () => {
    const r = buildExpensePayload(
      input({
        currency: "USD",
        amount: "10",
        fx_rate: "83.125",
        participants: [{ user_id: A }, { user_id: B }, { user_id: C }],
      }),
      "INR",
      periods,
    );
    if (!r.ok) throw new Error(r.message);
    expect(r.payload.base_amount).toBe(83125);
    expect(r.payload.allocations.map((a) => a.amount)).toEqual([334, 333, 333]);
    expect(r.payload.allocations.map((a) => a.base_amount)).toEqual([
      27709, 27708, 27708,
    ]);
  });

  it("shares the converted total in proportion for an exact split", () => {
    const r = buildExpensePayload(
      input({
        currency: "USD",
        amount: "10",
        fx_rate: "83.12",
        split_method: "exact",
        participants: [
          { user_id: A, amount: "3" },
          { user_id: B, amount: "7" },
        ],
      }),
      "INR",
      periods,
    );
    if (!r.ok) throw new Error(r.message);
    expect(r.payload.allocations).toEqual([
      { user_id: A, amount: 300, base_amount: 24936, override: false },
      { user_id: B, amount: 700, base_amount: 58184, override: false },
    ]);
  });

  it("explains what is wrong", () => {
    const msg = (o: Partial<ExpenseInput>) => {
      const r = buildExpensePayload(input(o), "INR", periods);
      return r.ok ? "ok" : r.message;
    };
    expect(msg({ amount: "0" })).toMatch(/above zero/);
    expect(msg({ amount: "10.555" })).toMatch(/2 decimal places/);
    expect(msg({ currency: "USD" })).toMatch(/1 USD is in INR/);
    expect(msg({ currency: "JPY", amount: "1", fx_rate: "0.001" })).toMatch(
      /smallest INR unit/,
    );
    expect(
      msg({
        split_method: "exact",
        participants: [
          { user_id: A, amount: "400" },
          { user_id: B, amount: "500" },
        ],
      }),
    ).toMatch(/100\.00 still to assign/);
    expect(
      msg({
        split_method: "exact",
        participants: [
          { user_id: A, amount: "600" },
          { user_id: B, amount: "500" },
        ],
      }),
    ).toMatch(/100\.00 more than the total/);
    expect(msg({ participants: [{ user_id: A }, { user_id: A }] })).toMatch(
      /twice/,
    );
  });

  it("flags an ineligible payer", () => {
    const r = buildExpensePayload(input({ payer_id: C }), "INR", periods);
    expect(r.ok && r.payload.payer_override).toBe(true);
  });
});

describe("expense schemas", () => {
  it("rejects unknown fields, bad categories and client-made allocations", () => {
    const base = { ...input(), request_id: crypto.randomUUID() };
    expect(createExpenseSchema.safeParse(base).success).toBe(true);
    for (const patch of [
      { category: "drinks" },
      { amount: "-5" },
      { amount: "1e5" },
      { fx_rate: "-1" },
      { currency: "usd" },
      { participants: [] },
      { allocations: [] },
      { created_by: A },
    ]) {
      expect(
        createExpenseSchema.safeParse({ ...base, ...patch }).success,
        JSON.stringify(patch),
      ).toBe(false);
    }
  });
});
