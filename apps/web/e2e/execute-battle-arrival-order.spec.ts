import fixture from "@api-fixtures/execute-battle-arrival-order.fixture";
import { stubCardArtwork } from "@e2e/card-artwork";
import { expect, test } from "@e2e/scenario-page";

test.use({ holdBotAfterTurn: 1 });

test("offers both On Play effects alongside Karakurumon's On Deletion and Retaliation after Execute", async ({
  scenario,
  page,
}) => {
  await stubCardArtwork(page);
  const refs = await scenario.openFixture(fixture, "normal", "none");
  await scenario.resolveUntil((state) => state.phase === "Main" && !state.pendingDecision);
  await page.getByRole("button", { name: /^end turn$/i }).click();
  await scenario.resolveUntil(
    (state) =>
      state.pendingDecision?.kind === "orderTriggers" &&
      state.players[0]!.trash.some((card) => card.cardId === "EX12-063"),
    (decision) => {
      if (decision.kind !== "selectCards") return {};
      if (decision.sourceCardId === "EX12-063") return { instanceId: refs.permanentId("defender") };
      if (decision.sourceCardId === "EX12-061") return { instanceId: refs.instanceId("firstDiscard") };
      if (decision.sourceCardId === "EX12-062") return { instanceId: refs.instanceId("secondDiscard") };
      return {};
    },
  );
  const choices = page.getByRole("list", { name: "Order pending effects", exact: true }).getByRole("listitem");
  await expect(choices).toHaveCount(4);
  await expect(choices.filter({ hasText: "Karakurumon" })).toHaveCount(2);
  await expect(choices.filter({ hasText: "Kaguyamon" })).toBeVisible();
  await expect(choices.filter({ hasText: "Amaterasumon" })).toBeVisible();
  await scenario.resolveUntil(
    (state) => state.turnSeat === 1 && !state.pendingDecision,
    (decision) =>
      decision.options.triggerCardIds?.includes("EX12-047") ? { triggerCardId: "EX12-047" } : { accept: false },
  );
  const after = await scenario.snapshot();
  const first = (await scenario.presentation()).events.find(
    (event) => event.kind === "effectTriggered" && (event.timing === "OnDestroyedAnyone" || event.timing === "OnPlay"),
  );
  expect(first).toMatchObject({ sourceCardId: "EX12-047", timing: "OnPlay" });
  expect(after.players[1]!.battleArea).toHaveLength(0);
  expect(after.players[0]!.battleArea.map((perm) => perm.topCard.cardId).toSorted()).toEqual(["EX12-047", "EX12-065"]);
  await scenario.healthy();
});
