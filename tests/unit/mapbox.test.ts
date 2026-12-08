import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildLegs,
  directions,
  formatMinutes,
  lookup,
  type Directions,
} from "@/lib/mapbox";

const DELHI = { lng: 77.2, lat: 28.6 };
const JAIPUR = { lng: 75.8, lat: 26.9 };
const PARIS = { lng: 2.35, lat: 48.85 };
const road: Directions = {
  duration: 5 * 3600 + 20 * 60,
  distance: 281_400,
  geometry: {
    coordinates: [
      [77.2, 28.6],
      [76.5, 27.8],
      [75.8, 26.9],
    ],
  },
};

afterEach(() => vi.unstubAllGlobals());

const mockFetch = (body: unknown, ok = true) => {
  const f = vi.fn(async () => ({ ok, json: async () => body }));
  vi.stubGlobal("fetch", f);
  return f;
};

describe("lookup / directions (Mapbox adapter)", () => {
  it("returns the first place found, URL-encoding the name", async () => {
    const f = mockFetch({
      features: [{ geometry: { coordinates: [75.8, 26.9] } }],
    });
    expect(await lookup("Jaipur, Rajasthan", "pk.x")).toEqual(JAIPUR);
    expect(String(f.mock.calls[0])).toContain("q=Jaipur%2C%20Rajasthan");
  });

  it("returns null when nothing is found, and throws on HTTP errors", async () => {
    mockFetch({ features: [] });
    expect(await lookup("Atlantis", "pk.x")).toBeNull();
    mockFetch({}, false);
    await expect(lookup("Delhi", "pk.x")).rejects.toThrow("geocode");
  });

  it("returns the first route, or null when there is none or the request fails", async () => {
    mockFetch({ routes: [road] });
    expect(await directions("driving", DELHI, JAIPUR, "pk.x")).toBe(road);
    mockFetch({ routes: [] });
    expect(await directions("driving", DELHI, JAIPUR, "pk.x")).toBeNull();
    mockFetch({}, false);
    expect(await directions("driving", DELHI, JAIPUR, "pk.x")).toBeNull();
  });
});

describe("buildLegs", () => {
  const stops = (...modes: (string | null)[]) =>
    modes.map((m, i) => ({ name: `S${i}`, modeToNext: m as never }));

  it("uses road routes for road modes, with time and distance", async () => {
    const route = vi.fn(async () => road);
    const [leg] = await buildLegs(stops("car", null), [DELHI, JAIPUR], route);
    expect(route).toHaveBeenCalledWith("driving", DELHI, JAIPUR);
    expect(leg).toMatchObject({
      kind: "road",
      minutes: 320,
      km: 281,
      fromIndex: 0,
      toIndex: 1,
    });
    expect(leg.line).toBe(road.geometry.coordinates);
  });

  it("draws flights as arcs and trains or unset modes as straight lines, without routing", async () => {
    const route = vi.fn(async () => road);
    const legs = await buildLegs(
      stops("flight", "train", null),
      [DELHI, PARIS, JAIPUR],
      route,
    );
    expect(route).not.toHaveBeenCalled();
    expect(legs.map((l) => l.kind)).toEqual(["flight", "direct"]);
    expect(legs[0].line.length).toBeGreaterThan(2); // great-circle points
    expect(legs[1].line).toEqual([
      [PARIS.lng, PARIS.lat],
      [JAIPUR.lng, JAIPUR.lat],
    ]);
  });

  it("falls back to a straight line when no road route exists", async () => {
    const [leg] = await buildLegs(
      stops("walk", null),
      [DELHI, JAIPUR],
      async () => null,
    );
    expect(leg.kind).toBe("direct");
    expect(leg.minutes).toBeUndefined();
  });

  it("skips legs touching a stop that wasn't found, keeping list positions", async () => {
    const legs = await buildLegs(
      stops(null, null, null),
      [DELHI, null, JAIPUR],
      async () => null,
    );
    expect(legs).toEqual([]);
    const two = await buildLegs(
      stops(null, null, null),
      [DELHI, JAIPUR, PARIS],
      async () => null,
    );
    expect(two.map((l) => [l.fromIndex, l.toIndex])).toEqual([
      [0, 1],
      [1, 2],
    ]);
  });
});

describe("formatMinutes", () => {
  it("formats minutes and hours", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatMinutes(200)).toBe("3 h 20 min");
  });
});
