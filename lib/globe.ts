/** Show the interactive globe only with a map token, WebGL, and no data-saver request. */
export function canShowGlobe(env: {
  token: string | undefined;
  webgl: boolean;
  saveData: boolean;
}) {
  return !!env.token && env.webgl && !env.saveData;
}

/** Index `delta` steps from `i` in a list of `n`, wrapping around both ends. */
export function cycle(i: number, delta: number, n: number) {
  return (((i + delta) % n) + n) % n;
}

/** "Plan a trip here": the create-trip form receives the place as a suggestion. */
export function planHref(d: { name: string; country: string }) {
  return `/trips/new?destination=${encodeURIComponent(`${d.name}, ${d.country}`)}`;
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
