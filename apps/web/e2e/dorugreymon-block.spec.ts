import fixtureDorugreymonBlockDigivolve from "../../api/src/engine/scenarios/dorugreymon-block-digivolve.fixture";
import { fixturePermanentId, fixtureInstanceId } from "../../api/src/engine/scenario/references";
import { test, expect } from "./scenario-page";

const DORUGREYMON = fixturePermanentId("own-dorugreymon");
const ATTACKER = fixturePermanentId("opponent-attacker");
const DORUGORAMON = fixtureInstanceId("dorugoramon-card");

test.use({
  holdBotAfterTurn: 3,
  // A list option must use Playwright's [value, options] form, or it is read as that pair.
  botMainIntents: [
    [{ type: "attack", attackerPermanentId: ATTACKER, target: { kind: "player" } }, { type: "endPhase" }],
    { scope: "test" },
  ],
});

test("DoruGreymon digivolves for free when it blocks the opponent's attack", async ({ scenario, page }) => {
  await scenario.openFixture(fixtureDorugreymonBlockDigivolve);
  await scenario.resolveUntil((s) => s.phase === "Main" && !s.pendingDecision);
  await page.getByRole("button", { name: /^End turn$/i }).click();

  // Decline Kosuke Kisakata's [End of All Turns] play, then let the bot's turn reach its attack.
  await scenario.resolveUntil(
    (s) => s.turnSeat === 1,
    () => ({ accept: false }),
  );
  // The bot's turn plays several phase banners before the attack, which outlasts resolveUntil's poll.
  await expect
    .poll(async () => (await scenario.snapshot()).combatWindow, { timeout: 30_000 })
    .toMatchObject({ kind: "block", seat: 0, attackerPermanentId: ATTACKER });
  expect((await scenario.snapshot()).combatWindow!.eligiblePermanentIds).toContain(DORUGREYMON);
  await expect(page.getByRole("region", { name: "Block window", exact: true })).toBeVisible();
  await page.locator(`[data-id="${DORUGREYMON}"][role="button"]`).click();
  await page
    .getByRole("dialog", { name: "Confirm block", exact: true })
    .getByRole("button", { name: "Block", exact: true })
    .click();

  const offers: (string | undefined)[] = [];
  await scenario.resolveUntil(
    (s) =>
      !s.combatWindow &&
      !s.pendingDecision &&
      !s.players[1]!.battleArea.some((permanent) => permanent.permanentId === ATTACKER),
    (decision) => {
      offers.push(decision.options.selectionGoal);
      // The battle deletion animation runs before the post-battle trigger order prompt.
      if (decision.kind === "orderTriggers") return { decisionBudgetMs: 10_000 };
      return { accept: decision.options.selectionGoal === "evolve" };
    },
  );

  expect(offers).toContain("evolve");
  const human = (await scenario.snapshot()).players[0]!;
  const doru = human.battleArea.find((permanent) => permanent.permanentId === DORUGREYMON);
  expect(doru?.topCard.cardId).toBe("BT16-064");
  expect(human.hand.some((card) => card.instanceId === DORUGORAMON)).toBe(false);
  expect(human.security).toHaveLength(3);
  await scenario.healthy();
});
