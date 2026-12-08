import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Same suite against a production build (what the evaluator sees). Build first:
// NEXT_DIST_DIR=.next-e2e with the local Supabase env, then this starts it.
export default defineConfig({
  ...base,
  webServer: {
    ...base.webServer,
    command: "npx next start --port 3100",
    env: {
      ...(base.webServer as { env: Record<string, string> }).env,
      NEXT_DIST_DIR: ".next-e2e",
    },
  },
});
