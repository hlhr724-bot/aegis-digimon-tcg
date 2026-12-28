import { expect, type Page } from "@playwright/test";
import { viewerPiles } from "@e2e/viewerPiles";

export async function expectViewerPilesReachable(page: Page) {
  for (const pile of viewerPiles) {
    const target = page.locator(pile);
    await expect(target, pile).toHaveCSS("opacity", "1");
    await expect
      .poll(
        () =>
          target.evaluate((element) => {
            const box = element.getBoundingClientRect();
            const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            return element.contains(hit);
          }),
        { message: `${pile} takes a tap at its centre` },
      )
      .toBe(true);
  }
}
