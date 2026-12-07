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

test("choose a theme, keep it on every route, through sign-out and on a new device (scenarios 1, 2, 5, 6)", async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await logIn(page);
  await page.goto("/settings");
  const saved = page.waitForResponse(
    (r) => r.url().endsWith("/api/v1/profile") && r.status() === 204,
  );
  await page.getByText("Aurora Wilderness", { exact: true }).click();
  await expect(
    page.getByRole("radio", { name: "Aurora Wilderness" }),
  ).toBeChecked();
  await expect(html(page)).toHaveAttribute("data-world", "aurora");
  await saved; // stored in the profile, not just this browser

  for (const path of ["/", "/trips", "/discover", "/notifications", "/about"]) {
    await page.goto(path);
    await expect(html(page)).toHaveAttribute("data-world", "aurora");
  }

  // "Match time of day": light by day, dark at night, on app pages too.
  await page.goto("/settings");
  const autoSaved = page.waitForResponse(
    (r) => r.url().endsWith("/api/v1/profile") && r.status() === 204,
  );
  await page.getByText("Match time of day").click();
  await autoSaved;
  // --surface is a plain token (#fff light, #192530 dark); --background is a color-mix.
  const surface = () =>
    page.evaluate(() =>
      getComputedStyle(document.body).getPropertyValue("--surface").trim(),
    );
  await page.goto("/?period=night");
  await expect(html(page)).toHaveAttribute("data-theme", "auto");
  await expect.poll(surface).toBe("#192530");
  await page.goto("/?period=daylight");
  await expect.poll(surface).toMatch(/^#fff(fff)?$/);

  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(html(page)).toHaveAttribute("data-world", "aurora");

  // "Close the browser and return": a fresh page in the same profile.
  await page.close();
  const again = await ctx.newPage();
  await again.goto("/login");
  await expect(html(again)).toHaveAttribute("data-world", "aurora");
  await ctx.close();

  // Another device: no cookies; the profile value is applied after sign-in and then remembered.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto("/login");
  await expect(html(p2)).toHaveAttribute("data-world", "mountain");
  await logIn(p2);
  await expect(html(p2)).toHaveAttribute("data-world", "aurora");
  const cookies = await other.cookies();
  expect(cookies.find((c) => c.name === "world")?.value).toBe("aurora");
  await other.close();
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
  await page.getByText("Mediterranean Elegance", { exact: true }).click(); // no wait
  await saved;
  await page.waitForLoadState("networkidle");
  await expect(html(page)).toHaveAttribute("data-world", "mediterranean");
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-world", "mediterranean");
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
