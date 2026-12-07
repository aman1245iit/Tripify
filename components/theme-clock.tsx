"use client";

import { useLayoutEffect } from "react";
import { currentPeriod } from "@/lib/html-prefs";
import { PERIODS, type Period } from "@/lib/themes";

/**
 * Keeps <html data-period> on the right time of day (or the manual day-cycle choice) without a reload. A once-a-minute check (one
 * Date read, attribute written only on change) plus a check when the tab becomes visible covers
 * sleep, time-zone and daylight-saving changes; CSS transitions do the crossfade.
 */
export function ThemeClock() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    const param =
      process.env.NODE_ENV === "development"
        ? new URLSearchParams(location.search).get("period")
        : null;
    const fixed = PERIODS.find((p) => p === param);
    const update = () => {
      const p: Period = fixed ?? currentPeriod();
      if (html.getAttribute("data-period") !== p)
        html.setAttribute("data-period", p);
    };
    update(); // also restores the attribute after React's dev-mode remount
    if (fixed) return; // dev test mode: ?period=… stays put
    const timer = setInterval(update, 60_000);
    const onVisible = () => document.visibilityState === "visible" && update();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
