import fixtureBt22101KyokoAlphamonOnUnsuspend from "../../api/src/engine/scenarios/bt22-101-kyoko-alphamon-on-unsuspend.fixture";
import { fixturePermanentId, fixtureInstanceId } from "../../api/src/engine/scenario/references";
import { test, expect, type DecisionPolicy } from "./scenario-page";

const KYOKO = fixturePermanentId("own-bt22-101-kyoko");
const ALPHAMON = fixtureInstanceId("bt22-101-alphamon-card");

function answerKyoko(kyokoGoals: (string | undefined)[]): DecisionPolicy {
  return (decision) => {
    if (decision.sourceCardId === "BT22-101") kyokoGoals.push(decision.options.selectionGoal);
    return { accept: true, cardId: "BT22-063" };
  };
}

// BT22-101 Kyoko Kuremi has no security condition of its own. BT22-063 Alphamon's [Kyoko Kuremi]
// requirement (3 or fewer security cards) is checked when her unsuspend effect activates
// (CR 15-8-3-7, Q4976). With 3 security cards, the unsuspend phase asks for the evolution card and Kyoko
// becomes Alphamon for 3 memory.
test("BT22-101: Kyoko Kuremi digivolves into Alphamon when she unsuspends with 3 security", async ({ scenario }) => {
  await scenario.openFixture(fixtureBt22101KyokoAlphamonOnUnsuspend, "normal", "none");

  const kyokoGoals: (string | undefined)[] = [];
  await scenario.resolveUntil(
    (s) =>
      s.phase === "Breeding" && !s.pendingDecision && s.players[0]!.battleArea.some((p) => p.permanentId === KYOKO),
    answerKyoko(kyokoGoals),
  );

  const after = await scenario.snapshot();
  const human = after.players[0]!;
  expect(human.security).toHaveLength(3);
  expect(kyokoGoals).toContain("evolve");
  const alphamon = human.battleArea.find((permanent) => permanent.permanentId === KYOKO);
  expect(alphamon?.topCard.cardId).toBe("BT22-063");
  expect(human.hand.some((card) => card.instanceId === ALPHAMON)).toBe(false);
  expect(after.memory).toBe(1);
  await scenario.healthy();
});
