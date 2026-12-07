import { describe, expect, it } from "vitest";
import {
  canShowGlobe,
  placeFromGeocode,
  formatLatLng,
  greatCircle,
  planHref,
  stopsByDay,
  tripDefaults,
} from "../../lib/globe";

describe("canShowGlobe", () => {
  it("needs only a token and WebGL", () => {
    expect(canShowGlobe({ token: "pk.x", webgl: true })).toBe(true);
    expect(canShowGlobe({ token: undefined, webgl: true })).toBe(false);
    expect(canShowGlobe({ token: "", webgl: true })).toBe(false);
    expect(canShowGlobe({ token: "pk.x", webgl: false })).toBe(false);
  });
});

describe("planHref", () => {
  it("encodes the place for the create-trip form", () => {
    expect(planHref({ name: "Cape Town", country: "South Africa" })).toBe(
      "/trips/new?destination=Cape%20Town%2C%20South%20Africa",
    );
  });
  it("leaves out an empty country", () => {
    expect(planHref({ name: "India", country: "" })).toBe(
      "/trips/new?destination=India",
    );
  });
});

describe("placeFromGeocode", () => {
  const feature = (feature_type: string, name: string, country: string) => ({
    properties: { feature_type, name, context: { country: { name: country } } },
  });
  it("takes the most specific place", () => {
    expect(
      placeFromGeocode({
        features: [
          feature("place", "Jaipur", "India"),
          feature("region", "Rajasthan", "India"),
        ],
      }),
    ).toEqual({ name: "Jaipur", country: "India" });
  });
  it("does not repeat a country's name", () => {
    expect(
      placeFromGeocode({ features: [feature("country", "India", "India")] }),
    ).toEqual({ name: "India", country: "" });
  });
  it("finds nothing on open water or a bad answer", () => {
    expect(placeFromGeocode({ features: [] })).toBeNull();
    expect(placeFromGeocode({ message: "Not Authorized" })).toBeNull();
    expect(placeFromGeocode(null)).toBeNull();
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

describe("greatCircle", () => {
  it("starts and ends at the two places", () => {
    const pts = greatCircle([77.2, 28.6], [-0.1, 51.5], 32);
    expect(pts).toHaveLength(33);
    expect(pts[0][0]).toBeCloseTo(77.2, 6);
    expect(pts[0][1]).toBeCloseTo(28.6, 6);
    expect(pts[32][0]).toBeCloseTo(-0.1, 6);
    expect(pts[32][1]).toBeCloseTo(51.5, 6);
  });

  it("bulges toward the pole, as a great circle does", () => {
    const pts = greatCircle([77.2, 28.6], [-0.1, 51.5], 32);
    expect(Math.max(...pts.map((p) => p[1]))).toBeGreaterThan(51.5);
  });

  it("stays continuous across the 180° meridian", () => {
    const pts = greatCircle([139.7, 35.7], [-122.4, 37.8]); // Tokyo -> San Francisco
    for (let i = 1; i < pts.length; i++)
      expect(Math.abs(pts[i][0] - pts[i - 1][0])).toBeLessThan(10);
    expect(pts.at(-1)![0]).toBeCloseTo(-122.4 + 360, 6);
  });

  it("draws a straight line for the same point or antipodes", () => {
    expect(greatCircle([10, 10], [10, 10])).toEqual([
      [10, 10],
      [10, 10],
    ]);
    expect(greatCircle([0, 0], [180, 0])).toHaveLength(2);
  });
});

describe("stopsByDay", () => {
  const day = (iso: string) => iso.slice(0, 10);
  it("groups by arrival (else departure), keeps list order, skips undated", () => {
    expect(
      stopsByDay(
        [
          { arrival_at: null, departure_at: "2026-01-02T08:00:00Z" },
          { arrival_at: "2026-01-02T12:00:00Z", departure_at: null },
          { arrival_at: null, departure_at: null },
          { arrival_at: "2026-01-04T09:00:00Z", departure_at: null },
          { arrival_at: "2026-01-02T20:00:00Z", departure_at: null },
        ],
        day,
      ),
    ).toEqual([
      { day: "2026-01-02", stops: [0, 1, 4] },
      { day: "2026-01-04", stops: [3] },
    ]);
  });
});
