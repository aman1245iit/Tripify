import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "../../lib/destinations";

describe("curated destinations", () => {
  it("have unique slugs and valid coordinates", () => {
    expect(new Set(DESTINATIONS.map((d) => d.slug)).size).toBe(
      DESTINATIONS.length,
    );
    for (const d of DESTINATIONS) {
      expect(d.slug).toMatch(/^[a-z0-9-]+$/);
      expect(d.lat).toBeGreaterThanOrEqual(-90);
      expect(d.lat).toBeLessThanOrEqual(90);
      expect(d.lng).toBeGreaterThanOrEqual(-180);
      expect(d.lng).toBeLessThanOrEqual(180);
    }
  });

  it("have alt text, copy and an Unsplash credit", () => {
    for (const d of DESTINATIONS) {
      expect(d.image).toBeTruthy();
      expect(d.imageAlt.length).toBeGreaterThan(10);
      expect(d.hook && d.bestSeason && d.country).toBeTruthy();
      expect(d.credit.url).toMatch(/^https:\/\/unsplash\.com\/photos\//);
    }
  });
});
