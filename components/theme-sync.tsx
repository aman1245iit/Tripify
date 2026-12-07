"use client";

import { useLayoutEffect } from "react";
import { readPrefCookie, setPref } from "@/lib/html-prefs";

/** The saved profile theme wins over this browser's cookie (e.g. first visit on a new device). */
export function ThemeSync({ theme }: { theme: "light" | "dark" }) {
  useLayoutEffect(() => {
    if (readPrefCookie("theme") !== theme) setPref("theme", theme);
  }, [theme]);
  return null;
}
