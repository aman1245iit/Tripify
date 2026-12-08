import Image from "next/image";
import type { CSSProperties } from "react";
import { THEMES, sceneFor, type Period, type World } from "@/lib/themes";

// How a borrowed photo is re-lit for another time of day: a sky-coloured wash, darker at night.
const RELIGHT: Record<
  Period,
  { filter: string; blend: CSSProperties["mixBlendMode"]; opacity: number }
> = {
  sunrise: { filter: "brightness(1.05)", blend: "soft-light", opacity: 0.85 },
  daylight: { filter: "none", blend: "soft-light", opacity: 0.4 },
  sunset: { filter: "saturate(1.1)", blend: "color", opacity: 0.45 },
  night: {
    filter: "brightness(0.6) saturate(0.8)",
    blend: "color",
    opacity: 0.6,
  },
};

/**
 * One world at one time of day: its own photo, or the closest photo of the same world re-lit with the
 * period's sky colours, or just the sky gradient. No hooks, so it works on the server and the client.
 */
export function ThemeScene({
  world,
  period,
  sizes,
  lazy = true,
}: {
  world: World;
  period: Period;
  sizes: string;
  lazy?: boolean;
}) {
  const { skyFrom, skyTo } = THEMES[world].periods[period];
  const { photo, relit } = sceneFor(world, period);
  const sky = `linear-gradient(160deg, ${skyFrom}, ${skyTo})`;
  const r = RELIGHT[period];
  return (
    // The sky gradient is the loading state, so no blur placeholder: the page holds 20 scenes and
    // their inlined previews were ~40 KB of HTML that barely compresses.
    <div className="absolute inset-0" style={{ backgroundImage: sky }}>
      {photo && (
        <Image
          src={photo.src}
          alt=""
          fill
          loading={lazy ? "lazy" : undefined}
          sizes={sizes}
          className="object-cover"
          style={relit ? { filter: r.filter } : undefined}
        />
      )}
      {photo && relit && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: sky,
            mixBlendMode: r.blend,
            opacity: r.opacity,
          }}
        />
      )}
    </div>
  );
}
