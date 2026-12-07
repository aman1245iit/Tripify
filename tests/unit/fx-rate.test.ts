import { describe, expect, it } from "vitest";
import { rateToString } from "../../lib/fx-rate";

describe("rateToString", () => {
  it("formats provider rates for storage", () => {
    expect(rateToString(92.78)).toBe("92.78");
    expect(rateToString(26105)).toBe("26105");
    expect(rateToString(0.0000383)).toBe("0.0000383");
    expect(rateToString(1)).toBe("1");
  });
  it("rejects unusable values", () => {
    for (const v of [0, -1, NaN, Infinity, "92.7", null, 1e-13, 1e13])
      expect(rateToString(v), String(v)).toBeNull();
  });
});
