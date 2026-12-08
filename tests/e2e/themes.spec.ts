import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Theme ecosystem scenarios (docs/proposals/THEME_ECOSYSTEM_PROPOSAL.md §4, milestone 7).
// Local Supabase stack only; the account is throwaway.

const s = JSON.parse(
  (() => {
    const out = execSync("npx supabase status -o json", { encoding: "utf8" });
    return out.slice(out.indexOf("{"));
  })(),
);
const PW = "e2e-password-123";
const email = `theme-${Date.now()}@test.local`;
const BASE = "http://localhost:3100";
// Same lists as lib/themes.ts (Playwright can't import its .jpg modules).
const WORLDS = ["mountain", "tropical", "mediterranean", "cultural", "aurora"];
const PERIODS = ["sunrise", "daylight", "sunset", "night"];

const html = (page: Page) => page.locator("html");
/** The one backdrop slot the CSS is currently showing. */
const shownSlot = (page: Page) =>
  page
    .locator(".theme-slot")
    .filter({ visible: true })
    .first()
    .getAttribute("data-slot");

async function logIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PW);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test.describe.configure({ mode: "serial", timeout: 120_000 });

test.beforeAll(async () => {
  const db = createClient(s.API_URL, s.PUBLISHABLE_KEY ?? s.ANON_KEY, {
    auth: { persistSession: false },
  });
  const { error } = await db.auth.signUp({ email, password: PW });
  if (error) throw error;
});

test("signed out: remembered theme + local time on login (scenarios 3, 4)", async ({
  browser,
}) => {
  for (const [hour, period] of [
    [12, "daylight"],
    [22, "night"],
  ] as const) {
    const ctx = await browser.newContext();
    await ctx.addCookies([{ name: "world", value: "tropical", url: BASE }]);
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date(2026, 11, 8, hour, 0));
    await page.goto("/login");
    await expect(html(page)).toHaveAttribute("data-world", "tropical");
    await expect(html(page)).toHaveAttribute("data-period", period);
    expect(await shownSlot(page)).toBe(`tropical-${period}`);
    await ctx.close();
  }
});

test("first visit falls back to Mountain Escape", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 8, 7, 0));
  await page.goto("/signup");
  await expect(html(page)).toHaveAttribute("data-world", "mountain");
  await expect(html(page)).toHaveAttribute("data-period", "sunrise");
});

test("period changes on its own at the boundary, no reload", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 11, 8, 15, 59, 0) });
  await page.goto("/login");
  await expect(html(page)).toHaveAttribute("data-period", "daylight");
  await page.evaluate(() => ((window as { marker?: number }).marker = 1));
  await page.clock.runFor(2 * 60_000);
  await expect(html(page)).toHaveAttribute("data-period", "sunset");
  expect(
    await page.evaluate(() => (window as { marker?: number }).marker),
  ).toBe(1); // same document: nothing reloaded
});

test("local time follows the browser's time zone (scenario 7)", async ({
  browser,
}) => {
  const instant = new Date("2026-12-08T12:00:00Z");
  for (const [timezoneId, period] of [
    ["Asia/Kolkata", "sunset"], // 17:30
    ["America/New_York", "sunrise"], // 07:00
  ] as const) {
    const ctx = await browser.newContext({ timezoneId });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(instant);
    await page.goto("/login");
    await expect(html(page)).toHaveAttribute("data-period", period);
    await ctx.close();
  }
});

const profileSaved = (page: Page) =>
  page.waitForResponse(
    (r) => r.url().endsWith("/api/v1/profile") && r.status() === 204,
  );
/**
 * Click the label of a visually hidden radio (theme cards, segmented choices). Waits for the page
 * to settle first: a click before React hydrates checks the radio but saves nothing, and the
 * test would then wait forever for the profile save.
 */
async function pick(page: Page, name: string) {
  await page.waitForLoadState("networkidle");
  await page
    .locator("label")
    .filter({ has: page.getByRole("radio", { name, exact: true }) })
    .click();
}
const cookie = async (page: Page, name: string) =>
  (await page.context().cookies()).find((c) => c.name === name)?.value;

test("active and default themes are independent: refresh, routes, sign-out, new device (tests B, C, D, F)", async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 8, 12, 0));
  await logIn(page);
  await page.goto("/settings");

  // Active = Mountain, Default = Aurora.
  // A new account is already on Mountain, so choosing it saves nothing.
  await pick(page, "Mountain Escape");
  await expect(html(page)).toHaveAttribute("data-world", "mountain");
  let saved = profileSaved(page);
  await page
    .getByRole("button", { name: "Set as default for Aurora Wilderness" })
    .click();
  await saved;
  await expect(
    page.getByText("Aurora Wilderness is now your default theme."),
  ).toBeVisible();
  await expect(html(page)).toHaveAttribute("data-world", "mountain");

  // Choosing Tropical changes only the active theme.
  saved = profileSaved(page);
  await pick(page, "Tropical Paradise");
  await saved;
  await expect(html(page)).toHaveAttribute("data-world", "tropical");
  await expect(html(page)).toHaveAttribute("data-default-world", "aurora");
  expect(await cookie(page, "default-world")).toBe("aurora");

  // Then Mediterranean, and refresh: both survive.
  saved = profileSaved(page);
  await pick(page, "Mediterranean Elegance");
  await saved;
  await page.reload();
  await expect(
    page.getByRole("radio", { name: "Mediterranean Elegance" }),
  ).toBeChecked();
  await expect(page.getByText("Default theme", { exact: true })).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Set as default for Aurora Wilderness" }),
  ).toHaveCount(0);

  // The full-screen backdrop shows the active theme on every app route.
  for (const path of [
    "/",
    "/trips",
    "/discover",
    "/notifications",
    "/settings",
  ]) {
    await page.goto(path);
    await expect(html(page)).toHaveAttribute("data-world", "mediterranean");
    expect(await shownSlot(page)).toBe("mediterranean-daylight");
  }

  // "Match time of day": light by day, dark at night, on app pages too.
  await page.goto("/settings");
  saved = profileSaved(page);
  await pick(page, "Match time of day");
  await saved;
  const text = () =>
    page.evaluate(() =>
      getComputedStyle(document.body).getPropertyValue("--text").trim(),
    );
  await page.goto("/?period=night");
  await expect(html(page)).toHaveAttribute("data-theme", "auto");
  await expect.poll(text).toBe("#f3f6f8");
  await page.goto("/?period=daylight");
  await expect.poll(text).toBe("#182230");

  // Sign out: the login page shows the default theme (Aurora), not the active one.
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(html(page)).toHaveAttribute("data-world", "aurora");
  await expect(html(page)).toHaveAttribute("data-period", "daylight");
  await expect.poll(() => shownSlot(page)).toBe("aurora-daylight");

  // Signing back in brings back the active theme.
  await logIn(page);
  await expect(html(page)).toHaveAttribute("data-world", "mediterranean");
  await ctx.close();

  // Another device: no cookies; the profile restores both after sign-in.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto("/login");
  await expect(html(p2)).toHaveAttribute("data-world", "mountain");
  await logIn(p2);
  await expect(html(p2)).toHaveAttribute("data-world", "mediterranean");
  expect(await cookie(p2, "world")).toBe("mediterranean");
  expect(await cookie(p2, "default-world")).toBe("aurora");
  await other.close();
});

test("day cycle: a fixed time of day changes only the environment, never the theme (test E)", async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 8, 12, 0));
  await logIn(page);
  await page.goto("/settings");
  const world = "mediterranean"; // the active theme the previous test saved
  await expect(html(page)).toHaveAttribute("data-world", world);
  for (const period of ["sunrise", "sunset", "night", "daylight"]) {
    const saved = profileSaved(page);
    await pick(page, period[0].toUpperCase() + period.slice(1));
    await saved;
    await expect(html(page)).toHaveAttribute("data-period", period);
    await expect(html(page)).toHaveAttribute("data-world", world);
    expect(await shownSlot(page)).toBe(`${world}-${period}`);
  }
  // Kept after reload although the clock says daylight… then back to automatic.
  let saved = profileSaved(page);
  await pick(page, "Night");
  await saved;
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-period", "night");
  saved = profileSaved(page);
  await pick(page, "Automatic");
  await saved;
  await expect(html(page)).toHaveAttribute("data-period", "daylight");
  await ctx.close();
});

test("mobile: the app backdrop and bottom nav follow the theme (test G)", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
  });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 8, 21, 0));
  await logIn(page);
  for (const path of ["/", "/trips", "/settings"]) {
    await page.goto(path);
    await expect(html(page)).toHaveAttribute("data-world", "mediterranean");
    await expect.poll(() => shownSlot(page)).toBe("mediterranean-night");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  }
  await ctx.close();
});

test("a theme picked before the page finishes loading is not undone by the saved profile", async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await logIn(page);
  await page.goto("/settings");
  const saved = page.waitForResponse(
    (r) => r.url().endsWith("/api/v1/profile") && r.status() === 204,
  );
  await pick(page, "Cultural Journey"); // no wait
  await saved;
  await page.waitForLoadState("networkidle");
  await expect(html(page)).toHaveAttribute("data-world", "cultural");
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-world", "cultural");
  await ctx.close();
});

test("all 20 theme × period combinations render their own backdrop (dev test mode)", async ({
  page,
}) => {
  for (const w of WORLDS)
    for (const p of PERIODS) {
      await page.goto(`/login?world=${w}&period=${p}`);
      await expect(html(page)).toHaveAttribute("data-world", w);
      await expect(html(page)).toHaveAttribute("data-period", p);
      await expect(
        page.locator(".theme-slot").filter({ visible: true }),
      ).toHaveCount(1);
      expect(await shownSlot(page)).toBe(`${w}-${p}`);
    }
});
