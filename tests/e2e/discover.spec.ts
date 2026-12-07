import { expect, test } from "@playwright/test";

// Discover → "Plan a trip here" → create trip → land on the trip (proposal M3).
// Signs up a fresh user on the local Supabase stack.

test("plan a trip from a Discover destination", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}@test.local`);
  await page.getByLabel("Password", { exact: true }).fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL(/\/signup/);

  await page.goto("/discover");
  await page.getByRole("link", { name: /Kyoto/ }).click();
  await expect(page).toHaveURL(/\/discover\/kyoto$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /Kyoto/ }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Plan a trip here" }).click();
  await expect(page).toHaveURL(
    /\/trips\/new\?destination=Kyoto%2C(%20|\+)Japan$/,
  );
  await expect(page.getByLabel("Trip name")).toHaveValue("Trip to Kyoto");
  await expect(page.getByLabel("Destination")).toHaveValue("Kyoto, Japan");

  await page.getByLabel("Starting from").fill("Delhi");
  await page.getByLabel("Start date").fill("2027-04-01");
  await page.getByLabel("End date").fill("2027-04-08");
  await page.getByRole("button", { name: "Create trip" }).click();

  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Trip to Kyoto" }),
  ).toBeVisible();
});
