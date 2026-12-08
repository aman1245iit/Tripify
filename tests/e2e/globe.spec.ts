import { expect, test, type Page } from "@playwright/test";

// Landing-page globe: pick any place by click or keyboard, reduced motion, no-WebGL fallback.

async function openGlobe(page: Page) {
  await page.goto("/welcome");
  await page
    .getByRole("heading", { name: "Explore the world" })
    .scrollIntoViewIfNeeded();
}

// Mapbox reverse geocoding, answered locally so the tests don't depend on the network.
async function fakeLookup(page: Page) {
  await page.route("**/search/geocode/v6/reverse**", (route) =>
    route.fulfill({
      json: {
        features: [
          {
            properties: {
              feature_type: "place",
              name: "Jaipur",
              context: { country: { name: "India" } },
            },
          },
        ],
      },
    }),
  );
}

const canvas = (page: Page) => page.locator(".mapboxgl-canvas");
const card = (page: Page) => page.getByRole("group", { name: "Picked place" });

test("there are no destination markers; a click anywhere picks that place", async ({
  page,
}) => {
  await fakeLookup(page);
  await openGlobe(page);
  await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".mapboxgl-marker")).toHaveCount(0);

  await canvas(page).click();
  await expect(
    card(page).getByRole("heading", { name: /Jaipur/ }),
  ).toBeVisible();
  await expect(
    card(page).getByRole("link", { name: "Plan a trip here" }),
  ).toHaveAttribute("href", "/trips/new?destination=Jaipur%2C%20India");
  await expect(page.getByText("Jaipur, India selected.")).toBeAttached();
  await expect(page.locator(".mapboxgl-marker")).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(card(page)).toBeHidden();
  await expect(page.locator(".mapboxgl-marker")).toHaveCount(0);
});

test("Enter on the focused globe picks the place in the centre", async ({
  page,
}) => {
  await fakeLookup(page);
  await openGlobe(page);
  await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
  await canvas(page).focus();
  await page.keyboard.press("Enter");
  await expect(
    card(page).getByRole("heading", { name: /Jaipur/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(canvas(page)).toBeFocused();
});

test("open water says so instead of offering a trip", async ({ page }) => {
  await page.route("**/search/geocode/v6/reverse**", (route) =>
    route.fulfill({ json: { features: [] } }),
  );
  await openGlobe(page);
  await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
  await canvas(page).click();
  await expect(
    card(page).getByText("No town or country here. Try a spot on land."),
  ).toBeVisible();
  await expect(card(page).getByRole("link")).toHaveCount(0);
});

test("a skip link leads past the globe to the destination list", async ({
  page,
}) => {
  await openGlobe(page);
  const skip = page.getByRole("link", {
    name: "Skip the globe and go to the destination list",
  });
  await expect(skip).toHaveAttribute("href", "#destinations");
  await expect(
    page.locator("#destinations").getByText("Kyoto").first(),
  ).toBeAttached();
});

/** Map centre as Mapbox renders it: compare two screenshots of the globe. */
const shot = (page: Page) => canvas(page).screenshot();

test("the globe spins on its own normally", async ({ page }) => {
  await openGlobe(page);
  await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(6_000);
  const start = await shot(page);
  await expect
    .poll(async () => (await shot(page)).equals(start), { timeout: 30_000 })
    .toBe(false);
});

test("the globe stays still under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openGlobe(page);
  await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
  // Give the map time to finish loading tiles (the spin would start then), then watch it.
  await page.waitForTimeout(8_000);
  const start = await shot(page);
  await page.waitForTimeout(3_000);
  expect((await shot(page)).equals(start)).toBe(true);
});

test("without WebGL the page offers the destination list instead", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type.includes("webgl")) return null;
      return original.call(this, type as "2d", ...(rest as []));
    } as typeof original;
  });
  await openGlobe(page);
  await expect(
    page.getByText("The interactive globe isn't available on this device."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Browse the destinations" }),
  ).toHaveAttribute("href", "#destinations");
  await expect(page.locator(".mapboxgl-canvas")).toHaveCount(0);
  await expect(
    page.locator("#destinations").getByText("Kyoto").first(),
  ).toBeVisible();
});

test("the dashboard has the same globe, and a picked place plans a trip", async ({
  page,
}) => {
  await fakeLookup(page);
  await page.goto("/signup");
  await page.getByLabel("Email").fill(`e2e-globe-${Date.now()}@test.local`);
  await page.getByLabel("Password", { exact: true }).fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL(/\/signup/);

  await page.goto("/");
  // On the dashboard the heading is already on screen while the globe box below it is not, so
  // scroll the whole section into view, as a visitor would (the globe loads once it is visible).
  await page
    .getByRole("region", { name: "Explore the world" })
    .evaluate((el) => el.scrollIntoView({ block: "end" }));
  await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".mapboxgl-marker")).toHaveCount(0);
  await canvas(page).click();
  await card(page).getByRole("link", { name: "Plan a trip here" }).click();
  await expect(page).toHaveURL(
    /\/trips\/new\?destination=Jaipur%2C(%20|\+)India$/,
  );
  await expect(page.getByLabel("Destination")).toHaveValue("Jaipur, India");
});
