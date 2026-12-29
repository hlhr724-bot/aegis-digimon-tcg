import fixture from "@api-fixtures/variable-digi-burst.fixture";
import { test, expect } from "@e2e/scenario-page";
import { stubCardArtwork } from "@e2e/card-artwork";

test("Rasenmon pays two of four sources and returns Herissmon after reducing DP", async ({ scenario, page }) => {
  await stubCardArtwork(page);
  const refs = await scenario.openFixture(fixture, "normal", "none");
  const hostId = refs.permanentId("rasenmon");
  await scenario.evolve("Rasenmon", hostId);
  await scenario.resolveUntil(
    (state) =>
      state.players[0]!.battleArea[0]!.topCard.instanceId === refs.instanceId("evolving") && !state.pendingDecision,
  );
  const before = await scenario.snapshot();
  expect(before.memory).toBe(3);
  expect(before.players[0]!.battleArea[0]!.stack).toHaveLength(4);
  await page.locator(`[data-drop="perm-you"][data-id="${hostId}"]`).click();
  await page.getByRole("button", { name: /^Activate effect:/ }).click();
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: "Confirm targets", exact: true });
  await expect(confirm).toBeDisabled();
  for (const alias of ["herissmon", "filmon"]) {
    await dialog.locator(`[data-instance-id="${refs.instanceId(alias)}"]`).click();
    await expect(confirm).toBeEnabled();
  }
  await confirm.click();
  await scenario.resolveUntil(
    (state) =>
      !state.pendingDecision && state.players[0]!.hand.some((card) => card.instanceId === refs.instanceId("herissmon")),
  );
  const after = await scenario.snapshot();
  expect(after.memory).toBe(before.memory);
  expect(after.players[0]!.battleArea[0]!.stack.map((card) => card.cardId)).toEqual(["BT7-003", "BT7-039"]);
  expect(after.players[0]!.trash.map((card) => card.instanceId)).toEqual([refs.instanceId("filmon")]);
  expect(after.players[1]!.battleArea[0]!.currentDP).toBe(5000);
  await scenario.healthy();
});
