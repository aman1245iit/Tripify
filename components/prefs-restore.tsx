"use client";

import { useLayoutEffect } from "react";
import { PREFS, readPrefCookie, type PrefName } from "@/lib/html-prefs";

/** Re-applies cookie prefs after React's dev-mode remount resets <html> attributes. No-op in production. */
export function PrefsRestore() {
  useLayoutEffect(() => {
    for (const name of Object.keys(PREFS) as PrefName[]) {
      const value = readPrefCookie(name);
      if (value) document.documentElement.setAttribute(`data-${name}`, value);
    }
  }, []);
  return null;
}
