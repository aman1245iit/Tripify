import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Same "@/" alias as tsconfig, so route handlers can be imported in tests.
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    // Playwright specs live in tests/e2e and run with `npm run test:e2e`.
    exclude: ["node_modules/**", "tests/e2e/**"],
    // `npm run test:coverage`. Unit tests own the domain logic in lib/; pages, components and
    // routes are covered by the Playwright and pgTAP suites instead.
    coverage: {
      provider: "v8",
      include: ["lib/**/*.ts"],
      exclude: [
        "lib/supabase/**", // client wiring
        "lib/api-client.ts", // browser fetch wrapper
        "lib/use-pref.ts", // React hook (browser storage)
        "lib/html-prefs.ts", // pre-paint browser script
      ],
      reporter: ["text-summary", "text"],
      // Fail CI if coverage drops; the money engine itself is at 100% of lines.
      thresholds: { lines: 90, statements: 90, functions: 85, branches: 85 },
    },
  },
});
