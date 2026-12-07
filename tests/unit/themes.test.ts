import { afterEach, describe, expect, it, vi } from "vitest";
import { PREFS_SCRIPT } from "../../lib/html-prefs";
import {
  MISSING_PHOTOS,
  PERIODS,
  THEME_CSS,
  THEMES,
  WORLDS,
  periodForHour,
} from "../../lib/themes";

describe("periodForHour", () => {
  it("maps local hours at every boundary", () => {
    const cases: [number, string][] = [
      [0, "night"],
      [4, "night"],
      [5, "sunrise"],
      [7, "sunrise"],
      [8, "daylight"],
      [15, "daylight"],
      [16, "sunset"],
      [18, "sunset"],
      [19, "night"],
      [23, "night"],
    ];
    for (const [h, p] of cases) expect(periodForHour(h)).toBe(p);
  });
});

// Runs the real pre-paint script against a fake document at a given local time.
function runScript(cookie: string, hour: number, pathname = "/") {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 8, hour, 30));
  const attrs: Record<string, string> = {};
  const document = {
    cookie,
    documentElement: {
      setAttribute: (k: string, v: string) => (attrs[k] = v),
      getAttribute: (k: string) => attrs[k] ?? null,
    },
  };
  new Function("document", "location", PREFS_SCRIPT)(document, {
    search: "",
    pathname,
  });
  return attrs;
}

describe("pre-paint script", () => {
  afterEach(() => vi.useRealTimers());

  it("applies the remembered theme and the local time of day", () => {
    expect(runScript("world=tropical; theme=auto", 12)).toEqual({
      "data-world": "tropical",
      "data-theme": "auto",
      "data-period": "daylight",
    });
    expect(runScript("world=tropical", 22)["data-period"]).toBe("night");
    expect(runScript("world=aurora", 6)).toMatchObject({
      "data-world": "aurora",
      "data-period": "sunrise",
    });
  });

  it("shows the default theme on signed-out pages only; the active one stays in the app", () => {
    const cookie = "world=tropical; default-world=aurora";
    for (const path of ["/login", "/signup", "/welcome"])
      expect(runScript(cookie, 12, path)["data-world"]).toBe("aurora");
    for (const path of ["/", "/trips", "/settings", "/about", "/loginx"])
      expect(runScript(cookie, 12, path)["data-world"]).toBe("tropical");
    // No default saved yet (older browser): the login page keeps the active theme.
    expect(runScript("world=tropical", 12, "/login")["data-world"]).toBe(
      "tropical",
    );
  });

  it("a fixed day-cycle choice wins over the clock; auto follows it", () => {
    expect(runScript("daycycle=night", 12)["data-period"]).toBe("night");
    expect(runScript("daycycle=sunrise", 22)["data-period"]).toBe("sunrise");
    expect(runScript("daycycle=auto", 22)["data-period"]).toBe("night");
    expect(runScript("daycycle=noon", 12)["data-period"]).toBe("daylight");
  });

  it("ignores unknown cookie values (keeps the server default)", () => {
    expect(runScript("world=<script>; theme=neon", 17)).toEqual({
      "data-period": "sunset",
    });
  });
});

describe("theme config", () => {
  it("has five worlds with four periods, valid colours and alt text", () => {
    expect(WORLDS).toHaveLength(5);
    for (const w of WORLDS) {
      const t = THEMES[w];
      expect(t.id).toBe(w);
      expect(t.name && t.description).toBeTruthy();
      expect(t.tint).toMatch(/^#[0-9a-f]{6}$/);
      for (const p of PERIODS) {
        const a = t.periods[p];
        expect(a.skyFrom).toMatch(/^#[0-9a-f]{6}$/);
        expect(a.skyTo).toMatch(/^#[0-9a-f]{6}$/);
        if (a.photo) {
          expect(a.photo.alt).toBeTruthy();
          expect(a.photo.credit.url).toMatch(/^https:\/\/unsplash\.com\//);
        }
        expect(THEME_CSS).toContain(`[data-slot="${w}-${p}"]`);
      }
    }
  });

  it("never uses a substitute for the user's Aurora night photograph", () => {
    expect(MISSING_PHOTOS).toContain("aurora/night");
  });
});

// WCAG contrast of body/secondary text on the tinted backgrounds (globals.css color-mix in srgb).
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const mix = (base: string, pct: number, tint: string) =>
  rgb(base).map((v, i) => v * pct + rgb(tint)[i] * (1 - pct));

// Colour `fg` at opacity `a` over `bg` (both as rgb arrays).
const over = (fg: number[], a: number, bg: number[]) =>
  fg.map((v, i) => v * a + bg[i] * (1 - a));
const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

// Mirrors app/globals.css and the app shell (app/(app)/layout.tsx, sidebar, bottom nav): the photo
// sits under a background-coloured scrim (80% light, 82% dark); cards are 80%-opaque surface over
// that, and nav bars 85% of that surface again.
// Worst case photo pixel: black under the light scrim, white under the dark one.
describe("themed app contrast over the full-screen photo", () => {
  it("text and secondary text stay at 4.5:1 or more in every world, light and dark", () => {
    const modes = [
      {
        bg: "#f7f8fa",
        bgPct: 0.94,
        surface: "#ffffff",
        surfacePct: 0.97,
        scrim: 0.8,
        photo: BLACK,
        text: ["#182230", "#454d5c"],
      },
      {
        bg: "#101820",
        bgPct: 0.88,
        surface: "#192530",
        surfacePct: 0.92,
        scrim: 0.82,
        photo: WHITE,
        text: ["#f3f6f8", "#b0bec8"],
      },
    ];
    for (const w of WORLDS) {
      const { tint } = THEMES[w];
      for (const m of modes) {
        const page = over(mix(m.bg, m.bgPct, tint), m.scrim, m.photo);
        const card = over(mix(m.surface, m.surfacePct, tint), 0.8, page);
        const nav = over(card, 0.85, page);
        for (const fg of m.text)
          for (const bg of [page, card, nav])
            expect(ratio(rgb(fg), bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
