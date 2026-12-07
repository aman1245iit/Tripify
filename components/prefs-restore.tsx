"use client";

import { useLayoutEffect } from "react";
import {
  DEFAULT_WORLD_PATHS,
  PREFS,
  readPrefCookie,
  type PrefName,
} from "@/lib/html-prefs";

/** Re-applies cookie prefs after React's dev-mode remount resets <html> attributes. No-op in production. */
export function PrefsRestore() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    for (const name of Object.keys(PREFS) as PrefName[]) {
      const value = readPrefCookie(name);
      if (value) html.setAttribute(`data-${name}`, value);
    }
    // Same rule as the pre-paint script: signed-out pages show the default theme.
    const def = readPrefCookie("default-world");
    if (def && DEFAULT_WORLD_PATHS.test(location.pathname))
      html.setAttribute("data-world", def);
  }, []);
  return null;
}
