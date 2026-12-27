import "#api/cards/index";
import { describe, expect, it } from "vitest";
import { Phase } from "@aegis/shared/schema/enums";
import type { ScenarioFixture } from "#api/engine/scenario/types";
import { advance } from "#api/engine/testkit/advance";
import { settle, settleAcrossTimers } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import { setupScenario } from "#api/engine/testkit/scenario";
import fixture from "#api/engine/scenarios/effect-ordered-attack-block-triggers-share-one-order.fixture";

const CRANIAMON = "EX13-062";
const HJADNINGAR_WALTZ = "BT27-100";
const TAI_KAMIYA = "ST15-14";
const ANGORAMON = "BT10-044";
const METAL_TYRANNOMON = "BT1-024";

async function blockOrderedAttack(scenario: ScenarioFixture) {
  const s = setupScenario(scenario, {
    autoAcceptOptional: true,
    autoSelectCards: true,
    autoOrderTriggers: false,
  });
  const loop = s.engine.startTurnLoop();
  const finish = async () => {
    s.engine.applyIntent(0, { type: "surrender" });
    await loop;
  };
  await settle(() => s.state.phase === Phase.Breeding);
  expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
  await advance(s.engine).waitForMainPhase(0);
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("hjadningarWaltz").instanceId })).toEqual({
    ok: true,
  });
  await settle(() => s.perm("orderedAttacker").attacksAtStartOfMainPhase && s.state.pendingDecision === undefined);
  expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
  await settle(() => s.state.turnSeat === 1 && s.state.phase === Phase.Breeding);
  expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
  await settle(() => s.state.combatWindow?.kind === "block");
  expect(
    s.engine.applyIntent(0, { type: "declareBlock", blockerPermanentId: s.perm("craniamon").permanentId }),
  ).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision?.kind === "orderTriggers");
  return { s, finish };
}

function getResolvedSourceCardIds(s: Awaited<ReturnType<typeof blockOrderedAttack>>["s"]): string[] {
  const blocked = s.events.findIndex((event) => event.kind === "blocked");
  return s.events
    .slice(blocked)
    .flatMap((event) => (event.kind === "effectResolved" && event.sourceCardId ? [event.sourceCardId] : []));
}

describe("Block triggers in an attack ordered by an effect", () => {
  it("lets the blocking player order target-change and suspension effects together", async () => {
    const { s, finish } = await blockOrderedAttack(fixture);
    try {
      const request = s.decisions.at(-1)!.req;
      const triggerKeys = request.options!.triggerKeys!;
      const triggerCardIds = request.options!.triggerCardIds!;
      expect([...triggerCardIds].sort()).toEqual([HJADNINGAR_WALTZ, CRANIAMON, TAI_KAMIYA].sort());
      expect(getResolvedSourceCardIds(s)).toEqual([]);

      const chosenOrder = [CRANIAMON, TAI_KAMIYA, HJADNINGAR_WALTZ];
      expect(
        s.engine.applyIntent(0, {
          type: "respondDecision",
          decisionId: request.decisionId,
          response: {
            kind: "orderTriggers",
            order: chosenOrder.map((cardId) => triggerKeys[triggerCardIds.indexOf(cardId)]!),
          },
        }),
      ).toEqual({ ok: true });
      await settleAcrossTimers(() => !observe(s.engine).isAttacking() && s.state.pendingDecision === undefined);
      expect(getResolvedSourceCardIds(s)).toEqual([...chosenOrder, METAL_TYRANNOMON]);
    } finally {
      await finish();
    }
  });

  it("resolves the turn player's suspension effect before the blocking player's target-change effect", async () => {
    const battleArea = [{ card: METAL_TYRANNOMON, as: "orderedAttacker", under: [{ card: ANGORAMON }] }];
    const { s, finish } = await blockOrderedAttack({
      ...fixture,
      board: { ...fixture.board, 1: { ...fixture.board[1]!, battleArea } },
    });
    try {
      expect(getResolvedSourceCardIds(s)).toEqual([ANGORAMON]);
      expect(s.decisions.at(-1)!.req.options!.triggerCardIds).toContain(TAI_KAMIYA);
    } finally {
      await finish();
    }
  });
});
