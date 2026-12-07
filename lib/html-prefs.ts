import { PERIODS, WORLDS, periodForHour, type Period } from "./themes";

// Display preferences kept as data-* attributes on <html>, persisted in plain cookies so an inline
// script can apply them before first paint (no flash). Not sensitive, so not HttpOnly.
// Sign-out leaves them in place. `world` is the active theme; `default-world` is the one the
// signed-out pages show (DECISIONS "Active and default theme"); only "Set as default" changes it.

export const PREFS = {
  // "auto" = light at sunrise/daylight, dark at sunset/night (CSS keys off data-period).
  theme: ["light", "dark", "auto"],
  world: WORLDS,
  "default-world": WORLDS,
  // "auto" = follow the local time; a period = keep that time of day.
  daycycle: ["auto", ...PERIODS],
  sidebar: ["expanded", "collapsed"],
} as const;

export type PrefName = keyof typeof PREFS;
export type PrefValue<N extends PrefName> = (typeof PREFS)[N][number];

/** Signed-out surfaces: they show the default theme instead of the active one. */
export const DEFAULT_WORLD_PATHS = /^\/(login|signup|welcome)\/?$/;

const DEV = process.env.NODE_ENV === "development";

/**
 * Runs in <head> before paint: copies allowed cookie values onto <html>, shows the default theme on
 * signed-out surfaces, and sets data-period from the day-cycle choice or the browser's local hour.
 * Dev only: ?world=…&period=… overrides them (world is saved like a choice).
 */
export const PREFS_SCRIPT = `(function(){try{var a=${JSON.stringify(PREFS)},d=document.documentElement,q=${DEV}?new URLSearchParams(location.search):null,w=q&&q.get("world");if(w&&a.world.indexOf(w)>-1)document.cookie="world="+w+"; path=/; max-age=31536000; SameSite=Lax";for(var k in a){var m=document.cookie.match(new RegExp("(?:^|; )"+k+"=([^;]*)"));if(m&&a[k].indexOf(m[1])>-1)d.setAttribute("data-"+k,m[1])}var dw=d.getAttribute("data-default-world");if(!w&&dw&&${DEFAULT_WORLD_PATHS}.test(location.pathname))d.setAttribute("data-world",dw);var P=${JSON.stringify(PERIODS)},p=q&&q.get("period"),c=d.getAttribute("data-daycycle");d.setAttribute("data-period",p&&P.indexOf(p)>-1?p:P.indexOf(c)>-1?c:(${periodForHour.toString()})(new Date().getHours()))}catch(e){}})()`;

export function readPrefCookie<N extends PrefName>(
  name: N,
): PrefValue<N> | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  const value = m?.[1] as PrefValue<N> | undefined;
  return value && (PREFS[name] as readonly string[]).includes(value)
    ? value
    : null;
}

/** The time of day to show: the manual choice, else the browser's local hour. */
export function currentPeriod(): Period {
  const c = document.documentElement.getAttribute("data-daycycle");
  return PERIODS.find((p) => p === c) ?? periodForHour(new Date().getHours());
}

/** Prefs set in this page since it loaded; the profile loaded with the page must not undo them. */
export const changedThisPage = new Set<PrefName>();

export function setPref<N extends PrefName>(name: N, value: PrefValue<N>) {
  changedThisPage.add(name);
  const html = document.documentElement;
  html.setAttribute(`data-${name}`, value);
  document.cookie = `${name}=${value}; path=/; max-age=31536000; SameSite=Lax`;
  if (name === "daycycle") html.setAttribute("data-period", currentPeriod());
}
