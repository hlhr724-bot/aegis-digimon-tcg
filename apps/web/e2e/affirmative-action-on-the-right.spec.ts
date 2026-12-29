import { expect, test } from "@playwright/test";

const DESKTOP = { width: 1440, height: 900 };
const TABLET = { width: 820, height: 1100 };
const PHONE = { width: 390, height: 844 };

const PROMPTS = [
  { prompt: "evo-cost", viewport: DESKTOP, right: /2 memory/, left: /4 memory/ },
  { prompt: "evo-cost", viewport: PHONE, right: /2 memory/, left: /4 memory/ },
  { prompt: "confirm-action", viewport: DESKTOP, right: "Play card", left: "Cancel" },
  { prompt: "barrier", viewport: DESKTOP, right: "Use", left: "Don't use" },
  { prompt: "barrier", viewport: PHONE, right: "Use", left: "Don't use" },
  { prompt: "select-hand", viewport: TABLET, right: "End Selection", left: "View board" },
];

for (const { prompt, viewport, right, left } of PROMPTS) {
  test(`${prompt} answers on the right at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(`/dev/effect-prompts?case=${prompt}&controls=0`);
    const affirmative = page.getByRole("button", { name: right, exact: true });
    const alternative = page.getByRole("button", { name: left, exact: true });
    await expect(affirmative).toBeVisible();
    await expect(alternative).toBeVisible();
    await expect
      .poll(async () => {
        const [affirmativeBox, alternativeBox] = await Promise.all([
          affirmative.boundingBox(),
          alternative.boundingBox(),
        ]);
        return (
          affirmativeBox !== null &&
          alternativeBox !== null &&
          affirmativeBox.y === alternativeBox.y &&
          affirmativeBox.x >= alternativeBox.x + alternativeBox.width
        );
      })
      .toBe(true);
  });
}
