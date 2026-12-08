import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

// Security headers from next.config.ts (docs/SECURITY.md §11): every page gets them, and the CSP
// keeps its strict parts. Guards against a header being dropped by a later edit.
const rules = (await nextConfig.headers?.()) ?? [];
const all = rules.find((r) => r.source === "/:path*");
const header = (key: string) =>
  all?.headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;

describe("security headers", () => {
  it("apply to every path", () => {
    expect(all).toBeDefined();
  });

  it.each([
    ["X-Frame-Options", "DENY"],
    ["X-Content-Type-Options", "nosniff"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
    ["Strict-Transport-Security", "max-age=63072000; includeSubDomains"],
    ["Cross-Origin-Opener-Policy", "same-origin-allow-popups"],
  ])("%s is %s", (key, value) => {
    expect(header(key)).toBe(value);
  });

  it("Permissions-Policy turns off camera, microphone and location", () => {
    const policy = header("Permissions-Policy") ?? "";
    for (const feature of ["camera", "microphone", "geolocation"])
      expect(policy).toContain(`${feature}=()`);
  });

  it("CSP blocks framing, plugins, foreign forms and base-tag hijacking", () => {
    const csp = header("Content-Security-Policy") ?? "";
    for (const directive of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ])
      expect(csp).toContain(directive);
    // 'unsafe-eval' is for the dev server only.
    expect(csp).not.toContain("'unsafe-eval'");
  });
});
