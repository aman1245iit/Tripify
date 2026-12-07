"use client";

import { useLayoutEffect } from "react";
import { changedThisPage, readPrefCookie, setPref } from "@/lib/html-prefs";
import type { Profile } from "@/server/profile";

/**
 * The saved profile wins over this browser's cookies (e.g. first sign-in on a new device). The cookies
 * then carry the choice through sign-out, so the login page shows the same theme. A choice the user
 * made on this page before this streamed in is newer than the profile it carries, so it is kept.
 */
export function ThemeSync({ theme, world }: Pick<Profile, "theme" | "world">) {
  useLayoutEffect(() => {
    const sync = (name: "theme" | "world", value: string) =>
      !changedThisPage.has(name) && readPrefCookie(name) !== value;
    if (sync("theme", theme)) setPref("theme", theme);
    // Dev test mode (?world=…) previews a theme without the profile undoing it.
    const preview =
      process.env.NODE_ENV === "development" &&
      new URLSearchParams(location.search).has("world");
    if (!preview && sync("world", world)) setPref("world", world);
  }, [theme, world]);
  return null;
}
