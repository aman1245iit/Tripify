"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import type {
  FilterSpecification,
  GeoJSONSource,
  LngLatBounds,
  Map as MapboxMap,
} from "mapbox-gl/esm";
import { Globe, Map as MapIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { focusRing } from "@/components/ui/styles";
import { formatDay, toLocalInput } from "@/lib/dates";
import { DRAFT_EVENT, latestDraft } from "@/lib/draft-stops";
import { greatCircle, stopsByDay } from "@/lib/globe";
import type { TravelMode } from "@/lib/validation/itinerary";

type MapStop = {
  id: string;
  name: string;
  modeToNext: TravelMode | null;
  arrival_at: string | null;
  departure_at: string | null;
};
type Found = { lng: number; lat: number } | null;
type Leg = {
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

const ACCENT = "#16a394";
const LINE = "#257de0";
const DIM = 0.35;
// Nothing matches: no day selected.
const NONE: FilterSpecification = ["in", ["get", "toIndex"], ["literal", [-1]]];

async function lookup(name: string, token: string): Promise<Found> {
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

const duration = (min: number) =>
  min < 60
    ? `${min} min`
    : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;

/**
 * Route map (docs/DECISIONS.md "Map provider"). Stop names are looked up on every view and
 * never stored, per Mapbox's terms for temporary geocoding. The text list below the map
 * carries the same information for screen readers and when the map can't load.
 * Map and Globe views share one map (projection switch); flights are drawn as great-circle arcs;
 * the day chips highlight the legs arriving on that day (proposal §4D).
 */
export function RouteMap({
  stops,
  token,
}: {
  stops: MapStop[];
  token: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const bounds = useRef<LngLatBounds | null>(null);
  const markers = useRef<(HTMLElement | undefined)[]>([]);
  const [ready, setReady] = useState(false);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<"map" | "globe">("map");
  const [days, setDays] = useState<{ day: string; stops: number[] }[]>([]);
  const [day, setDay] = useState<string | null>(null);
  const lastStop = useRef<[number, number] | null>(null);
  // Starts from a draft sent before this map mounted (e.g. after a trip's first stops).
  const [draft, setDraft] = useState<string[]>(latestDraft);
  const key = JSON.stringify(
    stops.map((s) => [s.name, s.modeToNext, s.arrival_at, s.departure_at]),
  );

  useEffect(() => {
    let cancelled = false;
    let map: MapboxMap | undefined;
    let frame = 0;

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
        const found = await Promise.all(list.map((s) => lookup(s.name, token)));
        const legsOut: Leg[] = [];
        for (let i = 0; i < list.length - 1; i++) {
          const a = found[i],
            b = found[i + 1];
          if (!a || !b) continue;
          const mode = list[i].modeToNext;
          const profile = mode ? PROFILE[mode] : undefined;
          const r = profile ? await route(profile, a, b) : null;
          const flight = mode === "flight";
          legsOut.push({
            from: list[i].name,
            to: list[i + 1].name,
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
        if (cancelled || !box.current) return;
        setLegs(legsOut);
        setMissing(list.filter((_, i) => !found[i]).map((s) => s.name));
        // Local calendar days, so computed in the browser only.
        setDays(stopsByDay(list, (iso) => toLocalInput(iso).slice(0, 10)));

        const points = found.flatMap((f, i) => (f ? [{ ...f, n: i + 1 }] : []));
        if (!points.length) return;
        lastStop.current = [points.at(-1)!.lng, points.at(-1)!.lat];
        const { Map, Marker, LngLatBounds } = await import("mapbox-gl/esm");
        if (cancelled || !box.current) return;
        const m = new Map({
          accessToken: token,
          container: box.current,
          center: [points[0].lng, points[0].lat],
          zoom: 5,
        });
        map = m;
        mapRef.current = m;
        for (const p of points) {
          // Mapbox writes the marker element's own opacity on every render, so the day dimming
          // goes on an inner element.
          const el = document.createElement("div");
          const dot = el.appendChild(document.createElement("div"));
          dot.className =
            "flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#172b4d] text-xs font-semibold text-white shadow transition-opacity";
          dot.textContent = String(p.n);
          markers.current[p.n - 1] = dot;
          new Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m);
        }
        const feature = (l: Leg) => ({
          type: "Feature" as const,
          properties: { kind: l.kind, toIndex: l.toIndex },
          geometry: { type: "LineString" as const, coordinates: l.line },
        });
        const animate =
          legsOut.some((l) => l.kind === "flight") &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches;
        m.on("load", () => {
          m.addSource("route", {
            type: "geojson",
            // Needed for line-trim-offset (the flight "draw" animation).
            lineMetrics: true,
            data: { type: "FeatureCollection", features: legsOut.map(feature) },
          });
          const kind = (k: Leg["kind"]): FilterSpecification => [
            "==",
            ["get", "kind"],
            k,
          ];
          m.addLayer({
            id: "highlight",
            type: "line",
            source: "route",
            filter: NONE,
            paint: {
              "line-color": ACCENT,
              "line-width": 9,
              "line-opacity": 0.55,
            },
          });
          m.addLayer({
            id: "road",
            type: "line",
            source: "route",
            filter: kind("road"),
            paint: { "line-color": LINE, "line-width": 3 },
          });
          m.addLayer({
            id: "direct",
            type: "line",
            source: "route",
            filter: kind("direct"),
            paint: {
              "line-color": LINE,
              "line-width": 2,
              "line-dasharray": [2, 2],
            },
          });
          m.addLayer({
            id: "flight",
            type: "line",
            source: "route",
            filter: kind("flight"),
            paint: {
              "line-color": LINE,
              "line-width": 2.5,
              "line-trim-offset": animate ? [0, 1] : [0, 0],
            },
          });
          // AI draft (not saved): dashed teal line on from the last stop, filled by the effect below.
          m.addSource("draft", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          });
          m.addLayer({
            id: "draft",
            type: "line",
            source: "draft",
            filter: ["==", ["geometry-type"], "LineString"],
            paint: {
              "line-color": ACCENT,
              "line-width": 2.5,
              "line-dasharray": [1.5, 1.5],
            },
          });
          m.addLayer({
            id: "draft-points",
            type: "circle",
            source: "draft",
            filter: ["==", ["geometry-type"], "Point"],
            paint: {
              "circle-radius": 5,
              "circle-color": "#ffffff",
              "circle-stroke-color": ACCENT,
              "circle-stroke-width": 2.5,
            },
          });
          // One-time draw of the flight arcs (skipped under reduced motion).
          if (animate) {
            const start = performance.now();
            const tick = (now: number) => {
              const p = Math.min(1, (now - start) / 1500);
              m.setPaintProperty(
                "flight",
                "line-trim-offset",
                p < 1 ? [p, 1] : [0, 0],
              );
              if (p < 1) frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
          }
          setReady(true);
        });
        if (points.length > 1) {
          const b = new LngLatBounds();
          for (const p of points) b.extend([p.lng, p.lat]);
          bounds.current = b;
          m.fitBounds(b, { padding: 48, maxZoom: 10, duration: 0 });
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      map?.remove();
      mapRef.current = null;
      bounds.current = null;
      markers.current = [];
      lastStop.current = null;
      setReady(false);
    };
    // `key` captures the stops; re-run only when names or modes change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, token]);

  // The AI draft arrives from TripSuggestions (a separate island on the page).
  useEffect(() => {
    const on = (e: Event) => setDraft((e as CustomEvent<string[]>).detail);
    window.addEventListener(DRAFT_EVENT, on);
    return () => window.removeEventListener(DRAFT_EVENT, on);
  }, []);

  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    let cancelled = false;
    // Looked up on view and never stored, like the stops. Unfound draft names are just left off.
    Promise.all(draft.map((n) => lookup(n, token).catch(() => null))).then(
      (found) => {
        if (cancelled || !mapRef.current) return;
        const pts = found.flatMap((f) => (f ? [[f.lng, f.lat]] : []));
        const start = lastStop.current;
        const line = start && pts.length ? [start, ...pts] : [];
        (m.getSource("draft") as GeoJSONSource | undefined)?.setData({
          type: "FeatureCollection",
          features: [
            ...pts.map((c) => ({
              type: "Feature" as const,
              properties: {},
              geometry: { type: "Point" as const, coordinates: c },
            })),
            ...(line.length
              ? [
                  {
                    type: "Feature" as const,
                    properties: {},
                    geometry: {
                      type: "LineString" as const,
                      coordinates: line,
                    },
                  },
                ]
              : []),
          ],
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [draft, ready, token]);

  // Map <-> Globe: same map, other projection. The globe zooms out far enough to look like one.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    m.setProjection(view === "globe" ? "globe" : "mercator");
    const b = bounds.current;
    if (view === "globe")
      m.easeTo({
        center: b ? b.getCenter() : m.getCenter(),
        zoom: Math.min(m.getZoom(), 2.2),
        duration: 1200,
      });
    else if (b) m.fitBounds(b, { padding: 48, maxZoom: 10, duration: 800 });
  }, [view, ready]);

  // Day timeline: highlight the legs arriving on that day and dim the other stops.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    const picked = days.find((d) => d.day === day)?.stops;
    m.setFilter(
      "highlight",
      picked ? ["in", ["get", "toIndex"], ["literal", picked]] : NONE,
    );
    for (const layer of ["road", "direct", "flight"])
      m.setPaintProperty(layer, "line-opacity", picked ? DIM + 0.25 : 1);
    markers.current.forEach((el, i) => {
      if (el)
        el.style.opacity = !picked || picked.includes(i) ? "1" : String(DIM);
    });
  }, [day, days, ready]);

  if (failed)
    return (
      <p className="text-sm text-text-secondary">
        The map couldn&apos;t load right now. The list below is the full route.
      </p>
    );

  const picked = days.find((d) => d.day === day);
  const toggle = (on: boolean) =>
    `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold ${focusRing} ${
      on
        ? "bg-primary text-white"
        : "border border-border bg-surface text-text hover:bg-background"
    }`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Map view" className="flex gap-1">
          <button
            type="button"
            aria-pressed={view === "map"}
            onClick={() => setView("map")}
            className={toggle(view === "map")}
          >
            <MapIcon className="size-4" aria-hidden="true" /> Map
          </button>
          <button
            type="button"
            aria-pressed={view === "globe"}
            onClick={() => setView("globe")}
            className={toggle(view === "globe")}
          >
            <Globe className="size-4" aria-hidden="true" /> Globe
          </button>
        </div>
        {days.length > 1 && (
          <div
            role="group"
            aria-label="Highlight one day on the map"
            className="flex flex-wrap gap-1"
          >
            <button
              type="button"
              aria-pressed={day === null}
              onClick={() => setDay(null)}
              className={toggle(day === null)}
            >
              All days
            </button>
            {days.map((d, i) => (
              <button
                key={d.day}
                type="button"
                aria-pressed={day === d.day}
                onClick={() => setDay(d.day)}
                className={toggle(day === d.day)}
              >
                Day {i + 1} · {formatDay(d.day)}
              </button>
            ))}
          </div>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {picked
          ? `${formatDay(picked.day)}: ${picked.stops.map((i) => stops[i].name).join(", ")}.`
          : ""}
      </p>
      <div
        ref={box}
        role="img"
        aria-label={`Map of the route: ${stops.map((s) => s.name).join(", then ")}`}
        className="h-72 w-full overflow-hidden rounded-xl border border-border bg-background sm:h-96"
      />
      {legs.some((l) => l.kind === "road") && (
        <ul className="space-y-1 text-sm text-text">
          {legs
            .filter((l) => l.kind === "road")
            .map((l) => (
              <li key={`${l.from}-${l.to}`}>
                {l.from} → {l.to}: about {duration(l.minutes!)} by road ({l.km}{" "}
                km)
              </li>
            ))}
        </ul>
      )}
      <p className="text-xs text-text-secondary">
        Solid lines follow roads; curved lines are flights (shortest path over
        the globe); dashed lines are straight (train or transport not set).
        Travel times are estimates.
        {draft.length > 0 &&
          " The teal dashed line is the AI draft: not saved until you add its stops."}
        {days.length > 1 &&
          " Days are grouped by each stop's arrival time (or departure, if no arrival); stops without times aren't in any day."}
        {missing.length > 0 &&
          ` Not found on the map: ${missing.join(", ")}. Try a more specific name, e.g. "Jaipur, Rajasthan".`}
      </p>
    </div>
  );
}
