import { expect, type Page } from "@playwright/test";
import { viewerPiles } from "@e2e/viewerPiles";

export async function expectViewerPilesCovered(page: Page) {
  for (const pile of viewerPiles) {
    await expect(page.locator(pile), pile).toHaveCSS("opacity", "0");
  }
}
