import { describe, expect, it } from "vitest";
import {
  canShowGlobe,
  cycle,
  formatLatLng,
  planHref,
  tripDefaults,
} from "../../lib/globe";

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

describe("tripDefaults", () => {
  it("suggests a name and destination from the query", () => {
    expect(tripDefaults("Kyoto, Japan")).toEqual({
      destination: "Kyoto, Japan",
      name: "Trip to Kyoto",
    });
  });

  it("ignores missing, empty or repeated params and caps length", () => {
    expect(tripDefaults(undefined)).toBeUndefined();
    expect(tripDefaults("   ")).toBeUndefined();
    expect(tripDefaults(["a", "b"])).toBeUndefined();
    const long = tripDefaults("x".repeat(500))!;
    expect(long.destination.length).toBe(120);
    expect(long.name.length).toBeLessThanOrEqual(120);
  });
});

describe("formatLatLng", () => {
  it("labels hemispheres", () => {
    expect(formatLatLng(35.0116, 135.7681)).toBe("35.01° N, 135.77° E");
    expect(formatLatLng(-13.1631, -72.545)).toBe("13.16° S, 72.55° W");
  });
});
