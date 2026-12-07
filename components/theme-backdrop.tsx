import { PERIODS, WORLDS } from "@/lib/themes";
import { ThemeScene } from "./theme-scene";

/**
 * Full-bleed scene for the current world and time of day, for cinematic surfaces only
 * (DECISIONS "Theme ecosystem" T4). The server can't know the visitor's theme or local hour, so every
 * slot is rendered and CSS shows the one matching <html data-world data-period>; the others are
 * display:none + lazy, so the browser never downloads them.
 * Place inside a `relative isolate` parent; add your own scrim on top.
 */
export function ThemeBackdrop({ sizes = "100vw" }: { sizes?: string }) {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
      {WORLDS.flatMap((w) =>
        PERIODS.map((p) => (
          <div
            key={`${w}-${p}`}
            data-slot={`${w}-${p}`}
            className="theme-slot absolute inset-0"
          >
            <ThemeScene world={w} period={p} sizes={sizes} />
          </div>
        )),
      )}
    </div>
  );
}
