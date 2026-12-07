"use client";

import { useLayoutEffect } from "react";
import { readPrefCookie } from "@/lib/html-prefs";

/**
 * Signed-out surfaces show the default theme, not the active one (DECISIONS "Active and default
 * theme"). The pre-paint script does this on a full page load; this covers client-side navigation
 * in and out (e.g. /welcome → /login → /about) and restores the active theme on the way out.
 */
export function DefaultWorldScope() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    const preview =
      process.env.NODE_ENV === "development" &&
      new URLSearchParams(location.search).has("world");
    const def = readPrefCookie("default-world");
    if (def && !preview) html.setAttribute("data-world", def);
    return () =>
      html.setAttribute("data-world", readPrefCookie("world") ?? "mountain");
  }, []);
  return null;
}
