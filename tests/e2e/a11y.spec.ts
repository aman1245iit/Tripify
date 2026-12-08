import { execSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Automated WCAG 2.2 AA scan (axe-core) of every main page, signed out and signed in with a real
// trip on the local Supabase stack. Complements the manual checks in docs/DESIGN_SYSTEM.md §11.

const s = JSON.parse(
  (() => {
    const out = execSync("npx supabase status -o json", { encoding: "utf8" });
    return out.slice(out.indexOf("{"));
  })(),
);
const TEST_PW = "e2e-password-123"; // throwaway account on the local Docker stack only
const EMAIL = `a11y-${Date.now()}@test.local`;
let tripId = "";

async function scan(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    // Mapbox draws the globe/map into a canvas: its alternative is the stop/destination list.
    .exclude(".mapboxgl-canvas")
    // The brand wordmark: WCAG 1.4.3 exempts logotypes from contrast; it is labelled "Tripify".
    .exclude("[data-logo]")
    .analyze();
  const report = violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join("\n  ")}`,
  );
  expect(report, `${path}\n${report.join("\n")}`).toEqual([]);
}

test.describe.configure({ mode: "serial", timeout: 120_000 });

test.beforeAll(async () => {
  const db = createClient(s.API_URL, s.PUBLISHABLE_KEY ?? s.ANON_KEY, {
    auth: { persistSession: false },
  });
  const { error } = await db.auth.signUp({ email: EMAIL, password: TEST_PW });
  if (error) throw error;
  const { data, error: e2 } = await db.rpc("create_trip", {
    p_name: "Kerala",
    p_origin: "Kochi",
    p_destination: "Munnar",
    p_start_date: "2026-12-01",
    p_end_date: "2026-12-20",
    p_base_currency: "INR",
  });
  if (e2) throw e2;
  tripId = data as string;
});

for (const path of [
  "/welcome",
  "/login",
  "/signup",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
]) {
  test(`signed out: ${path} has no WCAG 2.2 AA violations`, async ({
    page,
  }) => {
    await scan(page, path);
  });
}

test("signed in: every app and trip page has no WCAG 2.2 AA violations", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(TEST_PW);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/);

  for (const path of [
    "/",
    "/trips",
    "/trips/new",
    "/discover",
    "/notifications",
    "/settings",
    `/trips/${tripId}`,
    `/trips/${tripId}/itinerary`,
    `/trips/${tripId}/expenses`,
    `/trips/${tripId}/expenses/new`,
    `/trips/${tripId}/balances`,
    `/trips/${tripId}/analytics`,
    `/trips/${tripId}/members`,
    `/trips/${tripId}/settings`,
    `/trips/${tripId}/report`,
  ])
    await test.step(path, () => scan(page, path));
});
