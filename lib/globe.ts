/** Show the interactive globe on every device that has a map token and WebGL (DECISIONS "Globe on all devices"). */
export function canShowGlobe(env: {
  token: string | undefined;
  webgl: boolean;
}) {
  return !!env.token && env.webgl;
}

/** "Plan a trip here": the create-trip form receives the place as a suggestion. */
export function planHref(d: { name: string; country: string }) {
  return `/trips/new?destination=${encodeURIComponent([d.name, d.country].filter(Boolean).join(", "))}`;
}

export type Place = { name: string; country: string };

/**
 * The most specific place in a Mapbox v6 reverse-geocoding answer (asked for place, region,
 * country), or null for open water. A country carries no separate country name.
 */
export function placeFromGeocode(answer: unknown): Place | null {
  const p = (
    answer as {
      features?: {
        properties?: {
          name?: string;
          feature_type?: string;
          context?: { country?: { name?: string } };
        };
      }[];
    } | null
  )?.features?.[0]?.properties;
  if (!p?.name) return null;
  return {
    name: p.name,
    country:
      p.feature_type === "country" ? "" : (p.context?.country?.name ?? ""),
  };
}

/** Create-trip suggestions from `?destination=` (untrusted: trimmed and capped; the form re-validates). */
export function tripDefaults(destination: string | string[] | undefined) {
  const d =
    typeof destination === "string" ? destination.trim().slice(0, 120) : "";
  if (!d) return undefined;
  return {
    destination: d,
    name: `Trip to ${d.split(",")[0].trim()}`.slice(0, 120),
  };
}

/** "35.01° N, 135.77° E" */
export function formatLatLng(lat: number, lng: number) {
  return `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lng).toFixed(2)}° ${lng < 0 ? "W" : "E"}`;
}

type LngLat = [number, number];

/**
 * Points along the great circle from `a` to `b` (flight arcs). Longitudes are unwrapped so a
 * route across the 180° meridian stays one continuous line (Mapbox draws lng beyond ±180).
 */
export function greatCircle(a: LngLat, b: LngLat, steps = 64): LngLat[] {
  const rad = Math.PI / 180;
  const vec = ([lng, lat]: LngLat) => [
    Math.cos(lat * rad) * Math.cos(lng * rad),
    Math.cos(lat * rad) * Math.sin(lng * rad),
    Math.sin(lat * rad),
  ];
  const A = vec(a),
    B = vec(b);
  const d = Math.acos(
    Math.min(1, Math.max(-1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])),
  );
  // Same point or exact antipodes: no unique great circle, draw it straight.
  if (d < 1e-6 || Math.PI - d < 1e-6) return [a, b];
  const out: LngLat[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ka = Math.sin((1 - t) * d) / Math.sin(d),
      kb = Math.sin(t * d) / Math.sin(d);
    const [x, y, z] = [0, 1, 2].map((k) => ka * A[k] + kb * B[k]);
    let lng = Math.atan2(y, x) / rad;
    const lat = Math.atan2(z, Math.hypot(x, y)) / rad;
    const prev = out[i - 1]?.[0] ?? a[0];
    lng += Math.round((prev - lng) / 360) * 360;
    out.push([lng, lat]);
  }
  return out;
}

/**
 * Stop numbers (list positions, from 0) grouped by the day each stop starts: arrival time, else
 * departure time. `dayOf` turns an ISO instant into a "YYYY-MM-DD" day in the viewer's zone.
 * Undated stops belong to no day; nothing is guessed. Days sort by date, stops keep list order.
 */
export function stopsByDay(
  stops: { arrival_at: string | null; departure_at: string | null }[],
  dayOf: (iso: string) => string,
) {
  const days = new Map<string, number[]>();
  stops.forEach((s, i) => {
    const t = s.arrival_at ?? s.departure_at;
    if (!t) return;
    const day = dayOf(t);
    days.set(day, [...(days.get(day) ?? []), i]);
  });
  return [...days]
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([day, stops]) => ({ day, stops }));
}
