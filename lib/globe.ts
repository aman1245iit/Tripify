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
