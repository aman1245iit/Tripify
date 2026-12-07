"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * A timestamp shown in the viewer's own time zone. The server (and hydration) renders UTC,
 * then the browser switches to local time; useSyncExternalStore makes that swap safe.
 */
export function LocalDateTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    noop,
    () =>
      new Date(iso).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    () =>
      `${new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC`,
  );
  return (
    <time dateTime={iso} className="tabular-nums">
      {text}
    </time>
  );
}
