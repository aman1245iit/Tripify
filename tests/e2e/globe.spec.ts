import { expect, test, type Page } from "@playwright/test";

// Landing-page globe (proposal M2): keyboard selection, reduced motion, no-WebGL fallback.

async function openGlobe(page: Page) {
  await page.goto("/welcome");
  await page
    .getByRole("heading", { name: "Explore the world" })
    .scrollIntoViewIfNeeded();
}

const marker = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

/** Screen position Mapbox gives the first marker; it changes while the globe spins. */
const firstMarkerTransform = (page: Page) =>
  marker(page, "Kyoto, Japan").evaluate(
    (el) => (el as HTMLElement).style.transform,
  );

test("markers can be chosen and stepped through with the keyboard", async ({
  page,
}) => {
  await openGlobe(page);
  const kyoto = marker(page, "Kyoto, Japan");
  await expect(kyoto).toBeVisible({ timeout: 30_000 });

  await kyoto.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("group", { name: "Kyoto details" }),
  ).toBeVisible();
  await expect(kyoto).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Kyoto, Japan selected.")).toBeAttached();

  await page.keyboard.press("ArrowRight");
  const santorini = marker(page, "Santorini, Greece");
  await expect(santorini).toBeFocused();
  await expect(
    page.getByRole("group", { name: "Santorini details" }),
  ).toBeVisible();
  await expect(kyoto).toHaveAttribute("aria-pressed", "false");

  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("group", { name: "Santorini details" }),
  ).toBeHidden();
  await expect(santorini).toBeFocused();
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

test("the globe spins on its own normally", async ({ page }) => {
  await openGlobe(page);
  await expect(marker(page, "Kyoto, Japan")).toBeAttached({ timeout: 30_000 });
  const start = await firstMarkerTransform(page);
  await expect
    .poll(() => firstMarkerTransform(page), { timeout: 30_000 })
    .not.toBe(start);
});

test("the globe stays still under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openGlobe(page);
  await expect(marker(page, "Kyoto, Japan")).toBeAttached({ timeout: 30_000 });
  // Give the map time to finish loading (the spin would start then), then watch it.
  await page.locator(".mapboxgl-canvas").waitFor();
  await page.waitForTimeout(6_000);
  const start = await firstMarkerTransform(page);
  await page.waitForTimeout(3_000);
  expect(await firstMarkerTransform(page)).toBe(start);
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
