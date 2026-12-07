import type { StaticImageData } from "next/image";
import type { Credit } from "./destinations";
import bali from "../assets/destinations/bali.jpg";
import banff from "../assets/destinations/banff.jpg";
import hero from "../assets/destinations/hero.jpg";
import iceland from "../assets/destinations/iceland.jpg";
import kyoto from "../assets/destinations/kyoto.jpg";
import positano from "../assets/destinations/positano.jpg";
import santorini from "../assets/destinations/santorini.jpg";

// The single source for the five master themes ("worlds") and their four time-of-day periods
// (docs/proposals/THEME_ECOSYSTEM_PROPOSAL.md). Money/status colours never change per theme.

export const WORLDS = [
  "mountain",
  "tropical",
  "mediterranean",
  "cultural",
  "aurora",
] as const;
export type World = (typeof WORLDS)[number];

export const PERIODS = ["sunrise", "daylight", "sunset", "night"] as const;
export type Period = (typeof PERIODS)[number];

export const PERIOD_LABELS: Record<Period, string> = {
  sunrise: "Sunrise",
  daylight: "Daylight",
  sunset: "Sunset",
  night: "Night",
};

/**
 * Local hour (0–23) → period: sunrise 05–07, daylight 08–15, sunset 16–18, night 19–04.
 * Self-contained on purpose: its source is inlined into the pre-paint script (lib/html-prefs.ts).
 */
export function periodForHour(h: number): Period {
  return h < 5 || h >= 19
    ? "night"
    : h < 8
      ? "sunrise"
      : h < 16
        ? "daylight"
        : "sunset";
}

/** Unsplash License photos, self-hosted (DECISIONS "Photography"). */
export type Photo = { src: StaticImageData; alt: string; credit: Credit };

/** Atmosphere for one world × period: a sky gradient (photo fallback and tint) and a background tint. */
export type Atmosphere = { skyFrom: string; skyTo: string };

export type WorldTheme = {
  id: World;
  name: string;
  description: string;
  /** Mixed lightly into background/border tokens so each world has its own feel. */
  tint: string;
  periods: Record<Period, Atmosphere & { photo: Photo | null }>;
};

const unsplash = (photographer: string, id: string): Credit => ({
  photographer,
  url: `https://unsplash.com/photos/${id}`,
});

// shortcut: null = no licensed photo yet, the sky gradient shows instead (never another world's photo).
// Add photos to assets/themes/<world>/<period>.jpg and import them here.
export const THEMES: Record<World, WorldTheme> = {
  mountain: {
    id: "mountain",
    name: "Mountain Escape",
    description: "Alpine peaks, glacier lakes and high-country air.",
    tint: "#3f7d6e",
    periods: {
      sunrise: { skyFrom: "#f2c4a6", skyTo: "#6f83a8", photo: null },
      daylight: {
        skyFrom: "#8ec5e8",
        skyTo: "#2f6f9f",
        photo: {
          src: banff,
          alt: "Blue Lake Louise below snowy mountains in daylight",
          credit: unsplash("Christine Donaldson", "TV1jBQWiHwU"),
        },
      },
      sunset: {
        skyFrom: "#7a2e3a",
        skyTo: "#c9864a",
        photo: {
          src: hero,
          alt: "Snow-covered mountain ridge glowing pink under a dusk sky",
          credit: unsplash("Tomasz Smal", "_HJNQCoXVkU"),
        },
      },
      night: { skyFrom: "#0b1230", skyTo: "#26325f", photo: null },
    },
  },
  tropical: {
    id: "tropical",
    name: "Tropical Paradise",
    description: "Turquoise water, palm-lined beaches and island time.",
    tint: "#1b9ea3",
    periods: {
      sunrise: { skyFrom: "#f5b49e", skyTo: "#f3d5b5", photo: null },
      daylight: {
        skyFrom: "#5ccfd3",
        skyTo: "#1f86b8",
        photo: {
          src: bali,
          alt: "Green rice terraces on the tropical island of Bali in daylight",
          credit: unsplash("Niklas Weiss", "-2WlTWZLnRc"),
        },
      },
      sunset: { skyFrom: "#e06c5a", skyTo: "#eeae5a", photo: null },
      night: { skyFrom: "#061a33", skyTo: "#0f3a5c", photo: null },
    },
  },
  mediterranean: {
    id: "mediterranean",
    name: "Mediterranean Elegance",
    description: "Cliffside villages, terracotta roofs and olive groves.",
    tint: "#b8603e",
    periods: {
      sunrise: { skyFrom: "#f3d6b5", skyTo: "#e9ae92", photo: null },
      daylight: {
        skyFrom: "#7fb6e6",
        skyTo: "#2a6db3",
        photo: {
          src: positano,
          alt: "Colourful village of Positano on a steep hillside",
          credit: unsplash("Khachik Simonian", "TtDa6GZBIYI"),
        },
      },
      sunset: {
        skyFrom: "#a84a2a",
        skyTo: "#df9566",
        photo: {
          src: santorini,
          alt: "Cliffside village of Oia at sunset",
          credit: unsplash("Massimiliano Morosinotto", "YlsAD_HA5rw"),
        },
      },
      night: { skyFrom: "#0b1a3a", skyTo: "#2a2f55", photo: null },
    },
  },
  cultural: {
    id: "cultural",
    name: "Cultural Journey",
    description: "Temples, gardens and old streets full of stories.",
    tint: "#8a4b3b",
    periods: {
      sunrise: { skyFrom: "#e6d3bd", skyTo: "#b3a29c", photo: null },
      daylight: {
        skyFrom: "#a6c79e",
        skyTo: "#5a8766",
        photo: {
          src: kyoto,
          alt: "Rows of orange torii gates along a sunlit path in Kyoto",
          credit: unsplash("David Emrich", "EJvGBYjrwEA"),
        },
      },
      sunset: { skyFrom: "#84372c", skyTo: "#cf8c46", photo: null },
      night: { skyFrom: "#141a3a", skyTo: "#3a2a4a", photo: null },
    },
  },
  aurora: {
    id: "aurora",
    name: "Aurora Wilderness",
    description: "Snowbound ranges, still lakes and the Northern Lights.",
    tint: "#1f8f7c",
    periods: {
      sunrise: { skyFrom: "#9cb3d4", skyTo: "#e9bd78", photo: null },
      daylight: { skyFrom: "#cde1f0", skyTo: "#6990ba", photo: null },
      sunset: {
        skyFrom: "#4f4585",
        skyTo: "#c08a9c",
        photo: {
          src: iceland,
          alt: "Vestrahorn mountain reflected on a wet beach under a violet twilight sky",
          credit: unsplash("Luca Micheli", "ruWkmt3nU58"),
        },
      },
      // Must be the user's own Aurora photograph (assets/themes/aurora/night.jpg); never a substitute.
      night: { skyFrom: "#06122b", skyTo: "#0f4a4a", photo: null },
    },
  },
};

/** Slots still showing a gradient instead of a photo, e.g. "tropical/night". */
export const MISSING_PHOTOS = WORLDS.flatMap((w) =>
  PERIODS.filter((p) => !THEMES[w].periods[p].photo).map((p) => `${w}/${p}`),
);

// When a period has no photo of its own, borrow the closest one from the SAME world and re-light it.
const NEAREST: Record<Period, Period[]> = {
  sunrise: ["sunrise", "daylight", "sunset", "night"],
  daylight: ["daylight", "sunrise", "sunset", "night"],
  sunset: ["sunset", "daylight", "sunrise", "night"],
  night: ["night", "sunset", "daylight", "sunrise"],
};

/** The photo to show for a world × period, and whether it is borrowed from another period (so needs re-lighting). */
export function sceneFor(
  w: World,
  p: Period,
): { photo: Photo | null; relit: boolean } {
  for (const q of NEAREST[p]) {
    const photo = THEMES[w].periods[q].photo;
    if (photo) return { photo, relit: q !== p };
  }
  return { photo: null, relit: false };
}

/**
 * CSS for every world × period, generated from THEMES so colours live in one place.
 * Background/border tokens get a light tint of the world's colour; status colours are untouched.
 * Static data only (no user input), injected once in the root layout.
 */
export const THEME_CSS = WORLDS.map((w) => {
  const t = THEMES[w];
  const periods = PERIODS.map((p) => {
    const a = t.periods[p];
    const sel = `[data-world="${w}"][data-period="${p}"]`;
    return `${sel}{--sky-from:${a.skyFrom};--sky-to:${a.skyTo}}${sel} .theme-slot[data-slot="${w}-${p}"]{display:block}`;
  }).join("");
  return `[data-world="${w}"]{--world-tint:${t.tint}}${periods}`;
}).join("");
