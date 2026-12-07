import { describe, expect, it } from "vitest";
import { canShowGlobe, cycle, planHref } from "../../lib/globe";

describe("canShowGlobe", () => {
  it("needs a token and WebGL, and respects data saver", () => {
    expect(canShowGlobe({ token: "pk.x", webgl: true, saveData: false })).toBe(
      true,
    );
    expect(
      canShowGlobe({ token: undefined, webgl: true, saveData: false }),
    ).toBe(false);
    expect(canShowGlobe({ token: "", webgl: true, saveData: false })).toBe(
      false,
    );
    expect(canShowGlobe({ token: "pk.x", webgl: false, saveData: false })).toBe(
      false,
    );
    expect(canShowGlobe({ token: "pk.x", webgl: true, saveData: true })).toBe(
      false,
    );
  });
});

describe("cycle", () => {
  it("wraps both ways", () => {
    expect(cycle(0, 1, 3)).toBe(1);
    expect(cycle(2, 1, 3)).toBe(0);
    expect(cycle(0, -1, 3)).toBe(2);
    expect(cycle(1, -4, 3)).toBe(0);
  });
});

describe("planHref", () => {
  it("encodes the place for the create-trip form", () => {
    expect(planHref({ name: "Cape Town", country: "South Africa" })).toBe(
      "/trips/new?destination=Cape%20Town%2C%20South%20Africa",
    );
  });
});
