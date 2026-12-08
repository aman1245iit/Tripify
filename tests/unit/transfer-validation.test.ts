import { describe, expect, it } from "vitest";
import { transferSchema } from "@/lib/validation/transfer";

const A = "00000000-0000-4000-a000-00000000000a";
const B = "00000000-0000-4000-a000-00000000000b";
const ok = { request_id: crypto.randomUUID(), from_user: A, to_user: B };

describe("transferSchema (recorded payments)", () => {
  it("accepts a decimal amount between two people, trimmed", () => {
    const r = transferSchema.safeParse({ ...ok, amount: " 500.50 " });
    expect(r.success && r.data.amount).toBe("500.50");
  });

  it("refuses paying yourself", () => {
    const r = transferSchema.safeParse({ ...ok, to_user: A, amount: "10" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({
      path: ["to_user"],
      message: "Choose two different people.",
    });
  });

  it("refuses amounts that aren't plain positive decimals", () => {
    for (const amount of [
      "-5",
      "1e3",
      "12.34567",
      "1,000",
      "",
      "abc",
      "12345678901234",
    ])
      expect(transferSchema.safeParse({ ...ok, amount }).success, amount).toBe(
        false,
      );
  });

  it("refuses bad ids and extra fields (no client-chosen recorder or currency)", () => {
    expect(
      transferSchema.safeParse({ ...ok, from_user: "me", amount: "1" }).success,
    ).toBe(false);
    expect(
      transferSchema.safeParse({ ...ok, amount: "1", currency: "USD" }).success,
    ).toBe(false);
  });
});
