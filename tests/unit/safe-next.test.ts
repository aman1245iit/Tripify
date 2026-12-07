import { describe, expect, it } from "vitest";
import { safeNext } from "../../lib/safe-next";

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/join/abc")).toBe("/join/abc");
    expect(safeNext("/trips?x=1")).toBe("/trips?x=1");
  });

  it("rejects anything that could leave the site", () => {
    for (const bad of [
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "\\\\evil.com",
      "/\tevil.com",
      "javascript:alert(1)",
      "evil.com",
      "",
      null,
      undefined,
      "/" + "a".repeat(600),
    ]) {
      expect(safeNext(bad)).toBe("/");
    }
  });
});
