import { execSync } from "node:child_process";
import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against the LOCAL Supabase stack (Docker), never the hosted dev project:
// sign-up and trip creation write real rows. Start it first with `npx supabase start`.
function localSupabase() {
  let out: string;
  try {
    out = execSync("npx supabase status -o json", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    throw new Error("Local Supabase is not running: run `npx supabase start`.");
  }
  const s = JSON.parse(out.slice(out.indexOf("{")));
  return {
    NEXT_PUBLIC_SUPABASE_URL: s.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: s.PUBLISHABLE_KEY ?? s.ANON_KEY,
  };
}

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Software WebGL in headless Chromium, so the Mapbox globe can render.
        launchOptions: { args: ["--enable-unsafe-swiftshader"] },
      },
    },
  ],
  webServer: {
    command: `npx next dev --port ${PORT}`,
    url: `http://localhost:${PORT}/welcome`,
    timeout: 180_000,
    reuseExistingServer: false,
    // Process env wins over .env.local, so the app talks to local Supabase. The Mapbox token
    // still comes from .env.local.
    env: { ...localSupabase(), NEXT_DIST_DIR: ".next-e2e" },
  },
});
