import { describe, expect, it } from "vitest";

// WCAG 2.2 relative luminance / contrast ratio for the cinematic tokens in app/globals.css.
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
// Text drawn at `alpha` opacity over a background.
const over = (fg: string, alpha: number, bg: string) =>
  rgb(fg).map((v, i) => v * alpha + rgb(bg)[i] * (1 - alpha));

const NIGHT = "#101820";
const IVORY = "#f5f1e8";
const GLOW = "#20b8a5";

describe("cinematic surface contrast", () => {
  it("ivory body text at every opacity used meets 4.5:1 on night", () => {
    for (const a of [1, 0.85, 0.8, 0.75, 0.7])
      expect(ratio(over(IVORY, a, NIGHT), rgb(NIGHT))).toBeGreaterThanOrEqual(
        4.5,
      );
  });

  it("teal glow meets 4.5:1 on night (used for small uppercase text)", () => {
    expect(ratio(rgb(GLOW), rgb(NIGHT))).toBeGreaterThanOrEqual(4.5);
  });

  it("night text on the ivory button meets 4.5:1", () => {
    expect(ratio(rgb(NIGHT), rgb(IVORY))).toBeGreaterThanOrEqual(4.5);
  });
});
