import { invasionTitansDrawnOgreDiscard } from "@api-fixtures/invasion-titans-drawn-ogre-discard.fixture";
import { stubCardArtwork } from "@e2e/card-artwork";
import { expect, test } from "@e2e/scenario-page";

test("hand scroll buttons stay above the lifted card while choosing discards", async ({ scenario, page }) => {
  await stubCardArtwork(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => localStorage.setItem("aegis.hover-zoom", "true"));
  const refs = await scenario.openFixture(invasionTitansDrawnOgreDiscard({ handSizeAfterDiscard: 18 }));
  await scenario.play("Invasion of the Titans", "Option");
  const selection = page.getByRole("region", { name: "Hand selection", exact: true });
  await expect(selection).toBeVisible();
  const hand = page.getByTestId("hand");
  const forward = page.getByTestId("hand-scroll-forward");
  const back = page.getByTestId("hand-scroll-start");
  await expect(forward).toBeVisible();
  const bounds = (await forward.boundingBox())!;
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x - 18, y);
  await expect(page.locator(".game-hand-hover__face")).toBeVisible();
  await page.mouse.move(bounds.x - 12, y);
  await expect(page.getByTestId("card-zoom-preview")).toBeVisible();
  await page.mouse.move(x, y);
  expect(await forward.evaluate((button) => button.matches(":hover"))).toBe(true);
  await expect(page.getByTestId("card-zoom-preview")).toHaveCount(0);
  await page.mouse.click(x, y);
  await expect(back).toBeVisible();
  await expect.poll(() => hand.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await back.click();
  await expect(back).toHaveCount(0);
  await expect.poll(() => hand.evaluate((element) => element.scrollLeft)).toBe(0);
  await expect(hand.locator('[aria-pressed="true"]')).toHaveCount(0);
  for (const alias of ["discardFodder", "turnDraw"]) {
    await hand.locator(`[data-hand-instance-id="${refs.instanceId(alias)}"]`).press("Enter");
  }
  await selection.getByRole("button", { name: "End Selection", exact: true }).click();
  await scenario.resolveUntil((state) => !state.pendingDecision && state.players[0]!.trash.length === 2);
  expect((await scenario.snapshot()).players[0]!.trash.map((card) => card.instanceId)).toEqual(
    expect.arrayContaining([refs.instanceId("discardFodder"), refs.instanceId("turnDraw")]),
  );
  await scenario.healthy();
});
