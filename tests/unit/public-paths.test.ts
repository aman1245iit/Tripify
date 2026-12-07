import { describe, expect, it } from "vitest";
import { isPublic } from "../../lib/public-paths";

describe("isPublic", () => {
  it("lets signed-out visitors open the landing and auth pages", () => {
    for (const p of [
      "/welcome",
      "/login",
      "/signup",
      "/robots.txt",
      "/sitemap.xml",
      "/about",
      "/contact",
      "/privacy",
      "/terms",
      "/auth/callback",
      "/api/v1/fx",
    ])
      expect(isPublic(p)).toBe(true);
  });

  it("keeps app pages private", () => {
    for (const p of [
      "/",
      "/trips",
      "/trips/new",
      "/welcome/x",
      "/welcomex",
      "/settings",
      "/privacy/x",
    ])
      expect(isPublic(p)).toBe(false);
  });
});
