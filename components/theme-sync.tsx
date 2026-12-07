"use client";

import { useLayoutEffect } from "react";
import {
  changedThisPage,
  readPrefCookie,
  setPref,
  type PrefName,
  type PrefValue,
} from "@/lib/html-prefs";
import type { Profile } from "@/server/profile";

type Synced = Pick<Profile, "theme" | "world" | "defaultWorld" | "dayCycle">;

/**
 * The saved profile wins over this browser's cookies (e.g. first sign-in on a new device). The cookies
 * then carry the choices through sign-out, so the login page shows the default theme. A choice the
 * user made on this page before this streamed in is newer than the profile it carries, so it is kept.
 */
export function ThemeSync({ theme, world, defaultWorld, dayCycle }: Synced) {
  useLayoutEffect(() => {
    const sync = <N extends PrefName>(name: N, value: PrefValue<N>) => {
      if (!changedThisPage.has(name) && readPrefCookie(name) !== value)
        setPref(name, value);
    };
    sync("theme", theme);
    sync("default-world", defaultWorld);
    sync("daycycle", dayCycle);
    // Dev test mode (?world=…) previews a theme without the profile undoing it.
    const preview =
      process.env.NODE_ENV === "development" &&
      new URLSearchParams(location.search).has("world");
    if (!preview) sync("world", world);
  }, [theme, world, defaultWorld, dayCycle]);
  return null;
}
