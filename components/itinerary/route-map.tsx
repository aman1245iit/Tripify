"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState } from "react";
import type { TravelMode } from "@/lib/validation/itinerary";

type MapStop = { id: string; name: string; modeToNext: TravelMode | null };
type Found = { lng: number; lat: number } | null;
type Leg = {
  from: string;
  to: string;
  road: boolean;
  minutes?: number;
  km?: number;
  line: [number, number][];
};

const API = "https://api.mapbox.com";
// Road routing only where the mode travels on roads; others are drawn as straight lines.
const PROFILE: Partial<Record<TravelMode, string>> = {
  car: "driving",
  bus: "driving",
  bike: "driving", // two-wheeler
  walk: "walking",
};
// shortcut: looks up at most 50 stops per view; page through or store coordinates (permanent geocoding) if trips grow.
const MAX_LOOKUPS = 50;

const duration = (min: number) =>
  min < 60
    ? `${min} min`
    : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;

/**
 * Route map (docs/DECISIONS.md "Map provider"). Stop names are looked up on every view and
 * never stored, per Mapbox's terms for temporary geocoding. The text list below the map
 * carries the same information for screen readers and when the map can't load.
 */
export function RouteMap({
  stops,
  token,
}: {
  stops: MapStop[];
  token: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(stops.map((s) => [s.name, s.modeToNext]));

  useEffect(() => {
    let cancelled = false;
    let map: { remove(): void } | undefined;

    async function lookup(name: string): Promise<Found> {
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

    async function route(profile: string, a: Found, b: Found) {
      const r = await fetch(
        `${API}/directions/v5/mapbox/${profile}/${a!.lng},${a!.lat};${b!.lng},${b!.lat}?geometries=geojson&overview=full&access_token=${token}`,
      );
      if (!r.ok) return null;
      const j = (await r.json()) as {
        routes?: {
          duration: number;
          distance: number;
          geometry: { coordinates: [number, number][] };
        }[];
      };
      return j.routes?.[0] ?? null;
    }

    (async () => {
      try {
        const list = stops.slice(0, MAX_LOOKUPS);
        const found = await Promise.all(list.map((s) => lookup(s.name)));
        const legsOut: Leg[] = [];
        for (let i = 0; i < list.length - 1; i++) {
          const a = found[i],
            b = found[i + 1];
          if (!a || !b) continue;
          const mode = list[i].modeToNext;
          const profile = mode ? PROFILE[mode] : undefined;
          const r = profile ? await route(profile, a, b) : null;
          legsOut.push({
            from: list[i].name,
            to: list[i + 1].name,
            road: !!r,
            minutes: r ? Math.round(r.duration / 60) : undefined,
            km: r ? Math.round(r.distance / 1000) : undefined,
            line: r
              ? r.geometry.coordinates
              : [
                  [a.lng, a.lat],
                  [b.lng, b.lat],
                ],
          });
        }
        if (cancelled || !box.current) return;
        setLegs(legsOut);
        setMissing(list.filter((_, i) => !found[i]).map((s) => s.name));

        const points = found.flatMap((f, i) => (f ? [{ ...f, n: i + 1 }] : []));
        if (!points.length) return;
        const { Map, Marker, LngLatBounds } = await import("mapbox-gl/esm");
        if (cancelled || !box.current) return;
        const m = new Map({
          accessToken: token,
          container: box.current,
          center: [points[0].lng, points[0].lat],
          zoom: 5,
        });
        map = m;
        for (const p of points) {
          const el = document.createElement("div");
          el.className =
            "flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#172b4d] text-xs font-semibold text-white shadow";
          el.textContent = String(p.n);
          new Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m);
        }
        const feature = (l: Leg) => ({
          type: "Feature" as const,
          properties: { road: l.road },
          geometry: { type: "LineString" as const, coordinates: l.line },
        });
        m.on("load", () => {
          m.addSource("route", {
            type: "geojson",
            data: { type: "FeatureCollection", features: legsOut.map(feature) },
          });
          m.addLayer({
            id: "road",
            type: "line",
            source: "route",
            filter: ["==", ["get", "road"], true],
            paint: { "line-color": "#257de0", "line-width": 3 },
          });
          m.addLayer({
            id: "direct",
            type: "line",
            source: "route",
            filter: ["==", ["get", "road"], false],
            paint: {
              "line-color": "#257de0",
              "line-width": 2,
              "line-dasharray": [2, 2],
            },
          });
        });
        if (points.length > 1) {
          const b = new LngLatBounds();
          for (const p of points) b.extend([p.lng, p.lat]);
          m.fitBounds(b, { padding: 48, maxZoom: 10, duration: 0 });
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      map?.remove();
    };
    // `key` captures the stops; re-run only when names or modes change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, token]);

  if (failed)
    return (
      <p className="text-sm text-text-secondary">
        The map couldn&apos;t load right now. The list below is the full route.
      </p>
    );

  return (
    <div className="space-y-3">
      <div
        ref={box}
        role="img"
        aria-label={`Map of the route: ${stops.map((s) => s.name).join(", then ")}`}
        className="h-72 w-full overflow-hidden rounded-xl border border-border bg-background sm:h-96"
      />
      {legs.some((l) => l.road) && (
        <ul className="space-y-1 text-sm text-text">
          {legs
            .filter((l) => l.road)
            .map((l) => (
              <li key={`${l.from}-${l.to}`}>
                {l.from} → {l.to}: about {duration(l.minutes!)} by road ({l.km}{" "}
                km)
              </li>
            ))}
        </ul>
      )}
      <p className="text-xs text-text-secondary">
        Solid lines follow roads; dashed lines are straight (train, flight or
        transport not set). Travel times are estimates.
        {missing.length > 0 &&
          ` Not found on the map: ${missing.join(", ")}. Try a more specific name, e.g. "Jaipur, Rajasthan".`}
      </p>
    </div>
  );
}
