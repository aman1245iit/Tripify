import { greatCircle } from "./globe";
import type { TravelMode } from "./validation/itinerary";

// Mapbox adapter (docs/DECISIONS.md "Map provider"): temporary geocoding and road directions,
// called from the browser with the URL-restricted public token. Results are never stored.
const API = "https://api.mapbox.com";

// Road routing only where the mode travels on roads; others are drawn as straight lines.
const PROFILE: Partial<Record<TravelMode, string>> = {
  car: "driving",
  bus: "driving",
  bike: "driving", // two-wheeler
  walk: "walking",
};

// shortcut: looks up at most 50 stops per view; page through or store coordinates (permanent geocoding) if trips grow.
export const MAX_LOOKUPS = 50;

export type Point = { lng: number; lat: number };
export type Found = Point | null;
export type Directions = {
  duration: number; // seconds
  distance: number; // metres
  geometry: { coordinates: [number, number][] };
};
export type Leg = {
  from: string;
  to: string;
  /** List positions of the two stops, for day highlighting. */
  fromIndex: number;
  toIndex: number;
  kind: "road" | "direct" | "flight";
  minutes?: number;
  km?: number;
  line: [number, number][];
};

/** A place name to coordinates, or null if Mapbox finds nothing. Throws on HTTP errors. */
export async function lookup(name: string, token: string): Promise<Found> {
  const r = await fetch(
    `${API}/search/geocode/v6/forward?q=${encodeURIComponent(name)}&limit=1&access_token=${token}`,
  );
  if (!r.ok) throw new Error("geocode");
  const j = (await r.json()) as {
    features?: { geometry?: { coordinates?: [number, number] } }[];
  };
  const c = j.features?.[0]?.geometry?.coordinates;
  return c ? { lng: c[0], lat: c[1] } : null;
}

/** The fastest route between two points for a Mapbox profile, or null if there is none. */
export async function directions(
  profile: string,
  a: Point,
  b: Point,
  token: string,
): Promise<Directions | null> {
  const r = await fetch(
    `${API}/directions/v5/mapbox/${profile}/${a.lng},${a.lat};${b.lng},${b.lat}?geometries=geojson&overview=full&access_token=${token}`,
  );
  if (!r.ok) return null;
  const j = (await r.json()) as { routes?: Directions[] };
  return j.routes?.[0] ?? null;
}

/**
 * One leg per pair of adjacent stops that were both found: a road route where the mode uses
 * roads and one exists, a great-circle arc for flights, otherwise a straight line.
 */
export async function buildLegs(
  stops: { name: string; modeToNext: TravelMode | null }[],
  found: Found[],
  route: (profile: string, a: Point, b: Point) => Promise<Directions | null>,
): Promise<Leg[]> {
  const legs: Leg[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = found[i],
      b = found[i + 1];
    if (!a || !b) continue;
    const mode = stops[i].modeToNext;
    const profile = mode ? PROFILE[mode] : undefined;
    const r = profile ? await route(profile, a, b) : null;
    const flight = mode === "flight";
    legs.push({
      from: stops[i].name,
      to: stops[i + 1].name,
      fromIndex: i,
      toIndex: i + 1,
      kind: r ? "road" : flight ? "flight" : "direct",
      minutes: r ? Math.round(r.duration / 60) : undefined,
      km: r ? Math.round(r.distance / 1000) : undefined,
      line: r
        ? r.geometry.coordinates
        : flight
          ? greatCircle([a.lng, a.lat], [b.lng, b.lat])
          : [
              [a.lng, a.lat],
              [b.lng, b.lat],
            ],
    });
  }
  return legs;
}

/** "45 min", "2 h", "3 h 20 min". */
export const formatMinutes = (min: number) =>
  min < 60
    ? `${min} min`
    : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
