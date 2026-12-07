// Display preferences kept as data-* attributes on <html>, persisted in plain cookies so an inline
// script can apply them before first paint (no flash). Not sensitive, so not HttpOnly.

export const PREFS = {
  theme: ["light", "dark"],
  sidebar: ["expanded", "collapsed"],
} as const;

export type PrefName = keyof typeof PREFS;
export type PrefValue<N extends PrefName> = (typeof PREFS)[N][number];

/** Runs in <head> before paint: copies allowed cookie values onto <html>. */
export const PREFS_SCRIPT = `(function(){try{var a=${JSON.stringify(PREFS)};for(var k in a){var m=document.cookie.match(new RegExp("(?:^|; )"+k+"=([^;]*)"));if(m&&a[k].indexOf(m[1])>-1)document.documentElement.setAttribute("data-"+k,m[1])}}catch(e){}})()`;

export function readPrefCookie<N extends PrefName>(
  name: N,
): PrefValue<N> | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  const value = m?.[1] as PrefValue<N> | undefined;
  return value && (PREFS[name] as readonly string[]).includes(value)
    ? value
    : null;
}

export function setPref<N extends PrefName>(name: N, value: PrefValue<N>) {
  document.documentElement.setAttribute(`data-${name}`, value);
  document.cookie = `${name}=${value}; path=/; max-age=31536000; SameSite=Lax`;
}
