import fixture from "@api-fixtures/gammamon-gurimon-cost.fixture";
import { stubCardArtwork } from "@e2e/card-artwork";
import { expect, test } from "@e2e/scenario-page";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

for (const cost of [0, 1]) {
  test(`Gammamon digivolves over Gurimon for the chosen ${cost} memory on touch screens`, async ({
    scenario,
    page,
  }) => {
    await stubCardArtwork(page);
    const refs = await scenario.openFixture(fixture, "normal", "none");
    await scenario.resolveUntil((state) => state.phase === "Main" && !state.pendingDecision);
    await page.getByRole("button", { name: "Enlarge hand", exact: true }).tap();
    await page.locator(`[data-hand-instance-id="${refs.instanceId("gammamon")}"]`).tap();
    await page.getByRole("button", { name: "Digivolve", exact: true }).tap();
    await page.locator('[data-drop="breeding-you"]').tap();
    const routes = page.locator(".evo-cost-prompt__option");
    await expect(routes).toHaveCount(2);
    await expect(routes.locator(".evo-cost-prompt__cost")).toHaveText(["0", "1"]);
    await expect(routes.locator(".evo-cost-prompt__outcome")).toHaveText(["3 → 3", "3 → 2"]);
    await routes.nth(cost).tap();
    await scenario.resolveUntil(
      (state) =>
        state.players[0]!.breeding?.topCard.instanceId === refs.instanceId("gammamon") && !state.pendingDecision,
    );
    const after = await scenario.snapshot();
    expect(after.memory).toBe(3 - cost);
    expect(after.players[0]!.breeding?.stack.map((card) => card.cardId)).toEqual(["BT21-002"]);
    await scenario.healthy();
  });
}

test("a second tap on the breeding slot leaves the digivolution cost unpaid", async ({ scenario, page }) => {
  await stubCardArtwork(page);
  const refs = await scenario.openFixture(fixture, "normal", "none");
  await scenario.resolveUntil((state) => state.phase === "Main" && !state.pendingDecision);
  await page.getByRole("button", { name: "Enlarge hand", exact: true }).tap();
  await page.locator(`[data-hand-instance-id="${refs.instanceId("gammamon")}"]`).tap();
  await page.getByRole("button", { name: "Digivolve", exact: true }).tap();
  const slot = (await page.locator('[data-drop="breeding-you"]').boundingBox())!;
  const point = [slot.x + slot.width / 2, slot.y + slot.height / 2] as const;
  const routes = page.locator(".evo-cost-prompt__option");
  await page.touchscreen.tap(...point);
  await routes.first().waitFor();
  const paid = (await routes.nth(1).boundingBox())!;
  expect(point[0]).toBeGreaterThan(paid.x);
  expect(point[0]).toBeLessThan(paid.x + paid.width);
  expect(point[1]).toBeGreaterThan(paid.y);
  expect(point[1]).toBeLessThan(paid.y + paid.height);
  await page.touchscreen.tap(...point);
  await routes.nth(0).tap();
  await scenario.resolveUntil(
    (state) => state.players[0]!.breeding?.topCard.instanceId === refs.instanceId("gammamon") && !state.pendingDecision,
  );
  expect((await scenario.snapshot()).memory).toBe(3);
  await scenario.healthy();
});
