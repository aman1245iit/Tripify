import { PERIODS, WORLDS, periodForHour } from "./themes";

// Display preferences kept as data-* attributes on <html>, persisted in plain cookies so an inline
// script can apply them before first paint (no flash). Not sensitive, so not HttpOnly.
// Sign-out leaves them in place, so the login page keeps the user's theme.

export const PREFS = {
  // "auto" = light at sunrise/daylight, dark at sunset/night (CSS keys off data-period).
  theme: ["light", "dark", "auto"],
  world: WORLDS,
  sidebar: ["expanded", "collapsed"],
} as const;

export type PrefName = keyof typeof PREFS;
export type PrefValue<N extends PrefName> = (typeof PREFS)[N][number];

const DEV = process.env.NODE_ENV === "development";

/**
 * Runs in <head> before paint: copies allowed cookie values onto <html> and sets data-period from the
 * browser's local hour. Dev only: ?world=…&period=… overrides them (world is saved like a choice).
 */
export const PREFS_SCRIPT = `(function(){try{var a=${JSON.stringify(PREFS)},d=document.documentElement,q=${DEV}?new URLSearchParams(location.search):null,w=q&&q.get("world");if(w&&a.world.indexOf(w)>-1)document.cookie="world="+w+"; path=/; max-age=31536000; SameSite=Lax";for(var k in a){var m=document.cookie.match(new RegExp("(?:^|; )"+k+"=([^;]*)"));if(m&&a[k].indexOf(m[1])>-1)d.setAttribute("data-"+k,m[1])}var p=q&&q.get("period");d.setAttribute("data-period",p&&${JSON.stringify(PERIODS)}.indexOf(p)>-1?p:(${periodForHour.toString()})(new Date().getHours()))}catch(e){}})()`;

export function readPrefCookie<N extends PrefName>(
  name: N,
): PrefValue<N> | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  const value = m?.[1] as PrefValue<N> | undefined;
  return value && (PREFS[name] as readonly string[]).includes(value)
    ? value
    : null;
}

/** Prefs set in this page since it loaded; the profile loaded with the page must not undo them. */
export const changedThisPage = new Set<PrefName>();

export function setPref<N extends PrefName>(name: N, value: PrefValue<N>) {
  changedThisPage.add(name);
  document.documentElement.setAttribute(`data-${name}`, value);
  document.cookie = `${name}=${value}; path=/; max-age=31536000; SameSite=Lax`;
}
