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
function runScript(cookie: string, hour: number) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 8, hour, 30));
  const attrs: Record<string, string> = {};
  const document = {
    cookie,
    documentElement: {
      setAttribute: (k: string, v: string) => (attrs[k] = v),
    },
  };
  new Function("document", "location", PREFS_SCRIPT)(document, {
    search: "",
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

describe("tinted background contrast", () => {
  it("text and secondary text stay at 4.5:1 or more in every world", () => {
    for (const w of WORLDS) {
      const { tint } = THEMES[w];
      const light = mix("#f7f8fa", 0.98, tint);
      const dark = mix("#101820", 0.92, tint);
      for (const fg of ["#182230", "#667085"])
        expect(ratio(rgb(fg), light)).toBeGreaterThanOrEqual(4.5);
      for (const fg of ["#f3f6f8", "#b0bec8"])
        expect(ratio(rgb(fg), dark)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
