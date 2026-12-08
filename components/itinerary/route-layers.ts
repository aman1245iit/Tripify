import type { FilterSpecification, Map as MapboxMap } from "mapbox-gl/esm";
import type { Leg } from "@/lib/mapbox";

export const ACCENT = "#16a394";
const LINE = "#257de0";
// Nothing matches: no day selected.
export const NONE: FilterSpecification = [
  "in",
  ["get", "toIndex"],
  ["literal", [-1]],
];

/**
 * Add the route (road / straight / flight), the day highlight and the empty AI-draft layers to a
 * loaded map. Flight arcs draw in once unless reduced motion is on. Returns a cleanup function.
 */
export function addRouteLayers(m: MapboxMap, legs: Leg[]): () => void {
  let frame = 0;
  const animate =
    legs.some((l) => l.kind === "flight") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  m.addSource("route", {
    type: "geojson",
    // Needed for line-trim-offset (the flight "draw" animation).
    lineMetrics: true,
    data: {
      type: "FeatureCollection",
      features: legs.map((l) => ({
        type: "Feature" as const,
        properties: { kind: l.kind, toIndex: l.toIndex },
        geometry: { type: "LineString" as const, coordinates: l.line },
      })),
    },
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
    paint: { "line-color": ACCENT, "line-width": 9, "line-opacity": 0.55 },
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
    paint: { "line-color": LINE, "line-width": 2, "line-dasharray": [2, 2] },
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
  // AI draft (not saved): dashed teal line on from the last stop, filled in by RouteMap.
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
  if (animate) {
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1500);
      m.setPaintProperty("flight", "line-trim-offset", p < 1 ? [p, 1] : [0, 0]);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  return () => cancelAnimationFrame(frame);
}
