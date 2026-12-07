import { describe, expect, it } from "vitest";
import {
  membershipTimesSchema,
  tripSchema,
} from "../../../lib/validation/trip";

const trip = {
  name: " Rajasthan ",
  origin: "Delhi",
  destination: "Jaipur",
  start_date: "2026-01-01",
  end_date: "2026-01-07",
  base_currency: "INR",
};

describe("tripSchema", () => {
  it("accepts a valid trip and trims text", () => {
    const r = tripSchema.safeParse(trip);
    expect(r.success && r.data.name).toBe("Rajasthan");
  });

  it("rejects bad dates, currencies, blanks and extra fields", () => {
    for (const patch of [
      { end_date: "2025-12-31" },
      { start_date: "2026-02-30" },
      { base_currency: "XYZ1" },
      { base_currency: "inr" },
      { name: "   " },
      { name: "x".repeat(121) },
      { created_by: "someone" },
    ]) {
      expect(tripSchema.safeParse({ ...trip, ...patch }).success).toBe(false);
    }
  });
});

describe("membershipTimesSchema", () => {
  it("accepts open and closed periods", () => {
    expect(
      membershipTimesSchema.safeParse({
        joined_at: "2026-01-04T00:00:00Z",
        left_at: null,
      }).success,
    ).toBe(true);
    expect(
      membershipTimesSchema.safeParse({
        joined_at: "2026-01-04T00:00:00+05:30",
        left_at: "2026-01-06T00:00:00Z",
      }).success,
    ).toBe(true);
  });

  it("rejects leave before join and bad formats", () => {
    expect(
      membershipTimesSchema.safeParse({
        joined_at: "2026-01-06T00:00:00Z",
        left_at: "2026-01-04T00:00:00Z",
      }).success,
    ).toBe(false);
    expect(
      membershipTimesSchema.safeParse({ joined_at: "yesterday", left_at: null })
        .success,
    ).toBe(false);
  });
});
