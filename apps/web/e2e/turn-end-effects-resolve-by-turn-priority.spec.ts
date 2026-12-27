import fixture from "../../api/src/engine/scenarios/turn-end-effects-resolve-by-turn-priority.fixture";
import { test, expect } from "./scenario-page";

test("the turn player resolves their own turn-end effects and never orders the opponent's deletions", async ({
  scenario,
}) => {
  const { page } = scenario;
  const dismissNotices = async () => {
    await scenario.idle();
    const notices = page.getByRole("button", { name: /^Dismiss / });
    for (let remaining = await notices.count(); remaining > 0; remaining -= 1) await notices.first().click();
    await expect(notices).toHaveCount(0);
  };
  await scenario.openFixture(fixture, "normal", "none");
  await scenario.resolveUntil((s) => s.phase === "Main" && s.turnSeat === 0 && !s.pendingDecision);

  for (const played of [1, 2]) {
    const attacker = (await scenario.snapshot()).players[0]!.battleArea.find(
      (permanent) => permanent.topCard.cardId === "BT1-020" && !permanent.isSuspended,
    )!;
    await dismissNotices();
    await scenario.attack(attacker.permanentId);
    await scenario.resolveUntil(
      (s) =>
        !s.pendingDecision &&
        !s.combatWindow &&
        s.players[1]!.battleArea.filter((permanent) => permanent.topCard.cardId === "BT23-025").length === played,
    );
  }

  await dismissNotices();
  await page.getByRole("button", { name: /^End turn$/i }).click();
  const orderedCards: string[] = [];
  await scenario.resolveUntil(
    (s) => !s.players[1]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT23-025"),
    (decision) => {
      if (decision.kind === "orderTriggers") orderedCards.push(...(decision.options.triggerCardIds ?? []));
      return { accept: true };
    },
  );

  expect(orderedCards).not.toContain("BT23-025");
  expect((await scenario.snapshot()).players[0]!.security).toHaveLength(2);
  expect(scenario.errors).toEqual([]);
});
