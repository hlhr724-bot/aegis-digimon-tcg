import fixture from "@api-fixtures/hand-trash-before-security-play.fixture";
import { stubCardArtwork } from "@e2e/card-artwork";
import { expect, test } from "@e2e/scenario-page";

test("Plutomon can delete Aegiomon before its On Play during a security check", async ({ scenario, page }) => {
  await stubCardArtwork(page);
  const refs = await scenario.openFixture(fixture, "normal", "none");
  await scenario.resolveUntil((state) => state.phase === "Main" && !state.pendingDecision);
  await scenario.attack(refs.permanentId("attacker"));
  await scenario.resolveUntil(
    (state) =>
      !state.pendingDecision &&
      !state.combatWindow &&
      state.players[1]!.trash.some((card) => card.cardId === "BT24-034"),
    (decision) =>
      decision.kind === "selectCards" && decision.sourceCardId === "BT26-079" ? { decisionBudgetMs: 8_000 } : {},
  );
  const after = await scenario.snapshot();
  expect(after.players[0]!.hand).toHaveLength(4);
  expect(after.players[1]!.battleArea).toHaveLength(0);
  expect(after.players[1]!.securityCount).toBe(2);
  const triggered = (await scenario.presentation()).events.flatMap((event) =>
    event.kind === "effectTriggered" ? [event.sourceCardId] : [],
  );
  expect(triggered).toEqual(["BT26-097", "BT26-079", "BT26-059"]);
  await scenario.healthy();
});
