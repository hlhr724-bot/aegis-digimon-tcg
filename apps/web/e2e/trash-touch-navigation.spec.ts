import type { Locator } from "@playwright/test";
import fixture from "@api-fixtures/trash-touch-navigation.fixture";
import { test, expect } from "@e2e/scenario-page";
import { stubCardArtwork } from "@e2e/card-artwork";

async function swipeRow(row: Locator) {
  const page = row.page();
  await expect(row).toBeVisible();
  await row.scrollIntoViewIfNeeded();
  const bounds = (await row.boundingBox())!;
  const x = bounds.x + bounds.width * 0.73;
  const y = bounds.y + bounds.height * 0.45;
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 10; step++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - bounds.width * step * 0.05, y }],
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await session.detach();
  }
  await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBeGreaterThan(40);
}

async function pageThroughCards(row: Locator) {
  const container = row.locator("..");
  const forward = container.getByRole("button", { name: "Show cards to the right" });
  const back = container.getByRole("button", { name: "Show cards to the left" });
  await expect(forward).toBeVisible();
  await expect(back).toHaveCount(0);
  await forward.tap();
  await expect(back).toBeVisible();
  await back.tap();
  await expect(back).toHaveCount(0);
  for (let step = 0; step < 12; step++) {
    const before = await row.evaluate((element) => element.scrollLeft);
    await forward.tap();
    await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBeGreaterThan(before);
    if (await row.evaluate((element) => element.scrollWidth - element.clientWidth - element.scrollLeft <= 1)) {
      break;
    }
  }
  await expect(forward).toHaveCount(0);
  await expect(back).toBeVisible();
  await expect(row.locator(":scope > :last-child")).toBeInViewport({ ratio: 0.95 });
}

test.use({ hasTouch: true, isMobile: true, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => stubCardArtwork(page));

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  for (const { dark, navigation } of [
    { dark: true, navigation: "swipe" },
    { dark: false, navigation: "buttons" },
  ]) {
    test(`navigates trash by ${navigation} and recovers the last copy at ${viewport.width}px in ${dark ? "dark" : "light"} mode`, async ({
      scenario,
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript((enabled) => localStorage.setItem("aegis:darkMode", String(enabled)), dark);
      const refs = await scenario.openFixture(fixture);
      await scenario.resolveUntil((state) => state.phase === "Main" && !state.pendingDecision);
      const viewer = page.locator(".trash-sheet__row");
      const close = page.locator(".pile-viewer [data-arena-cancel]");
      await page.locator(".game-utility-slot--opp-trash").tap();
      await pageThroughCards(viewer);
      await close.tap();
      await page.locator(".game-utility-slot--you-trash").tap();
      if (navigation === "swipe") {
        await swipeRow(viewer);
      } else {
        await viewer.locator(".trash-viewer__set-aside").first().tap();
        const filter = page.getByRole("switch", { name: "Only cards set aside" });
        await filter.tap();
        await expect(viewer.locator(".trash-sheet__card")).toHaveCount(1);
        await expect(page.locator(".pile-viewer .decision-scroll-row__button")).toHaveCount(0);
        await filter.tap();
        await pageThroughCards(viewer);
      }
      await close.tap();
      await scenario.play("Matt Ishida", "Tamer");
      const candidates = page.locator(".decision-overlay__grid--scroll");
      await expect(candidates).toBeVisible();
      if (navigation === "swipe") {
        await swipeRow(candidates);
      } else {
        await pageThroughCards(candidates);
      }
      await expect(page.locator('.decision-overlay__candidate[aria-pressed="true"]')).toHaveCount(0);
      const chosen = refs.instanceId("copy-0");
      const last = candidates.locator(".decision-overlay__candidate").last();
      await expect(last).toHaveAttribute("data-instance-id", chosen);
      await last.tap();
      await page.getByRole("button", { name: "Confirm targets", exact: true }).tap();
      await scenario.resolveUntil(
        (state) => !state.pendingDecision && state.players[0]!.hand.some((card) => card.instanceId === chosen),
      );
      expect((await scenario.snapshot()).players[0]!.trash).toHaveLength(17);
      await scenario.healthy();
    });
  }
}
