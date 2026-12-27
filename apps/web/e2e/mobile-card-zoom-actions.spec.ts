import { expect, test } from "@playwright/test";

test.use({ hasTouch: true });

for (const viewport of [
  { width: 402, height: 812 },
  { width: 375, height: 667 },
  { width: 812, height: 375 },
]) {
  test(`printed card text leaves the zoom buttons tappable at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => localStorage.setItem("aegis.card-zoom-printed-text", "shown"));
    await page.goto("/dev/mobile?specimen=card-zoom&frame=1&locale=en");
    const zoom = page.locator(".card-zoom");
    await expect(zoom).toHaveAttribute("data-printed-text", "shown");

    const art = (await zoom.locator(".card-zoom-art").boundingBox())!;
    const details = (await zoom.locator(".card-zoom__details").boundingBox())!;
    const actions = (await zoom.locator(".card-zoom__actions").boundingBox())!;
    expect(details.height).toBeGreaterThan(100);
    expect(details.y).toBeGreaterThanOrEqual(art.y + art.height);
    expect(actions.y).toBeGreaterThanOrEqual(details.y + details.height);

    await zoom.getByRole("button", { name: "Close", exact: true }).tap({ trial: true });
    await zoom.getByRole("button", { name: "Hide card text", exact: true }).tap();
    await expect(zoom).toHaveAttribute("data-printed-text", "hidden");
  });
}

test("card name uses the light overlay text color in the light theme", async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 812 });
  await page.addInitScript(() => {
    localStorage.setItem("aegis:darkMode", "false");
    localStorage.setItem("aegis.card-zoom-printed-text", "shown");
  });
  await page.goto("/dev/mobile?specimen=card-zoom&frame=1&locale=en");
  const details = page.locator(".card-zoom__details");
  const overlayTextColor = await details
    .locator(".card-zoom__printed")
    .first()
    .evaluate((element) => getComputedStyle(element).color);
  await expect(details.locator("> strong")).toHaveCSS("color", overlayTextColor);
});
