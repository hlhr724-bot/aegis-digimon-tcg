import fixture from "@api-fixtures/field-card-size-by-viewport.fixture";
import { stubCardArtwork } from "@e2e/card-artwork";
import { expect, test } from "@e2e/scenario-page";

test.use({ holdBotAfterTurn: 0 });

for (const dark of [false, true]) {
  test(`shows the chosen memory marker colors on both turns in ${dark ? "dark" : "light"} mode`, async ({
    page,
    scenario,
  }) => {
    await stubCardArtwork(page);
    await page.addInitScript((enabled) => localStorage.setItem("aegis:darkMode", String(enabled)), dark);
    await scenario.openFixture(fixture);
    await scenario.idle();
    const marker = page.locator(".game-memory-coin--marker");
    const number = marker.locator(".game-memory-coin__n");
    function getPortraitColor() {
      return marker.evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
    }
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      const portrait = viewport.height > viewport.width;
      if (portrait) {
        await page.getByLabel("Match menu", { exact: true }).click();
      }
      await page.getByRole("button", { name: "Match settings", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Match settings" });
      const yours = dialog.getByRole("group", { name: "Your turn" });
      const opponents = dialog.getByRole("group", { name: "Opponent's turn" });
      if (!portrait) {
        await expect(yours.getByRole("radio", { name: "Blue" })).toBeChecked();
        await yours.getByRole("radio", { name: "Green" }).check();
        await expect(yours.getByRole("radio", { name: "Green" })).toBeChecked();
        await yours.getByLabel("Custom").fill("#112233");
      } else {
        await opponents.getByRole("textbox", { name: "HEX" }).fill("#FFddBB");
      }
      await expect(yours.getByLabel("Custom")).toHaveValue("#112233");
      await expect(opponents.getByLabel("Custom")).toHaveValue(portrait ? "#ffddbb" : "#ffc342");
      await dialog.getByRole("button", { name: "Close", exact: true }).first().click();
      await expect(dialog).toBeHidden();
      await expect(number).toHaveCSS("color", "rgb(255, 255, 255)");
      if (!portrait) {
        await expect(marker).toHaveCSS("background-color", "rgb(17, 34, 51)");
      } else {
        await expect.poll(getPortraitColor).toBe("rgb(17, 34, 51)");
      }
    }
    await page.getByRole("button", { name: /^end turn$/i }).click();
    await expect(page.locator(".game-memory-gauge")).toHaveAttribute("aria-description", "Opponent's turn");
    await expect.poll(getPortraitColor).toBe("rgb(255, 221, 187)");
    await expect(number).toHaveCSS("color", "rgb(0, 0, 0)");
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(marker).toHaveCSS("background-color", "rgb(255, 221, 187)");
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(marker).toHaveCSS("background-color", "rgb(255, 221, 187)");
    await scenario.healthy();
  });
}
