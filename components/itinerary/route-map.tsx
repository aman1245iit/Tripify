"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import type {
  GeoJSONSource,
  LngLatBounds,
  Map as MapboxMap,
} from "mapbox-gl/esm";
import { useEffect, useRef, useState } from "react";
import { formatDay, toLocalInput } from "@/lib/dates";
import { DRAFT_EVENT, latestDraft } from "@/lib/draft-stops";
import { stopsByDay } from "@/lib/globe";
import {
  buildLegs,
  directions,
  formatMinutes,
  lookup,
  MAX_LOOKUPS,
  type Leg,
} from "@/lib/mapbox";
import type { TravelMode } from "@/lib/validation/itinerary";
import { addRouteLayers, NONE } from "./route-layers";
import { RouteMapControls } from "./route-map-controls";

type MapStop = {
  id: string;
  name: string;
  modeToNext: TravelMode | null;
  arrival_at: string | null;
  departure_at: string | null;
};

const DIM = 0.35;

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
    let stopAnimation = () => {};

    (async () => {
      try {
        const list = stops.slice(0, MAX_LOOKUPS);
        const found = await Promise.all(list.map((s) => lookup(s.name, token)));
        const legsOut = await buildLegs(list, found, (profile, a, b) =>
          directions(profile, a, b, token),
        );
        if (cancelled || !box.current) return;
        setLegs(legsOut);
        setMissing(list.filter((_, i) => !found[i]).map((s) => s.name));
        // Local calendar days, so computed in the browser only.
        setDays(stopsByDay(list, (iso) => toLocalInput(iso).slice(0, 10)));

        const points = found.flatMap((f, i) => (f ? [{ ...f, n: i + 1 }] : []));
        const last = points.at(-1);
        if (!last) return;
        lastStop.current = [last.lng, last.lat];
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
        m.on("load", () => {
          stopAnimation = addRouteLayers(m, legsOut);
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
      stopAnimation();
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
  return (
    <div className="space-y-3">
      <RouteMapControls
        view={view}
        onView={setView}
        days={days}
        day={day}
        onDay={setDay}
      />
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
            .filter(
              (l): l is Leg & { minutes: number } =>
                l.kind === "road" && l.minutes !== undefined,
            )
            .map((l) => (
              <li key={`${l.from}-${l.to}`}>
                {l.from} → {l.to}: about {formatMinutes(l.minutes)} by road (
                {l.km} km)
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
