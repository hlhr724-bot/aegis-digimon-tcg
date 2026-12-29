import "#api/cards/index";
import { expect, it } from "vitest";
import fixture from "#api/engine/scenarios/hand-trash-before-security-play.fixture";
import { advance } from "#api/engine/testkit/advance";
import { finishTurnLoop } from "#api/engine/testkit/finishTurnLoop";
import { settleAcrossTimers } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import { setupScenario } from "#api/engine/testkit/scenario";

it.each([true, false])(
  "resolves Plutomon before Aegiomon's pending On Play only when ZombiePlutomon trashes a hand (%s)",
  async (trashesHand) => {
    const s = setupScenario(
      {
        ...fixture,
        board: {
          ...fixture.board,
          0: { ...fixture.board[0], hand: fixture.board[0].hand.slice(0, trashesHand ? 5 : 3) },
        },
      },
      {
        autoAcceptOptional: true,
        autoSelectCards: true,
        declinePrompts: ["Barrier"],
      },
    );
    await s.ready();
    const loop = s.engine.startTurnLoop();
    try {
      await advance(s.engine).waitForMainPhase(0);
      expect(
        s.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: s.perm("attacker").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await settleAcrossTimers(
        () =>
          s.events.some((event) => event.kind === "attackEnded") &&
          !observe(s.engine).isAttacking() &&
          !s.state.pendingDecision,
      );
      const order = s.events.flatMap((event) => (event.kind === "effectTriggered" ? [event.sourceCardId] : []));
      expect(order).toEqual(["BT26-097", "BT26-079", trashesHand ? "BT26-059" : "BT24-034"]);
      const [attacker, defender] = s.state.players;
      expect(attacker!.hand).toHaveLength(4);
      expect(defender!.battleArea.map((perm) => perm.topCard.cardId)).toEqual(
        trashesHand ? [] : ["BT24-034", "BT24-085"],
      );
      expect(defender!.security).toHaveLength(trashesHand ? 2 : 1);
      expect(defender!.trash.some((card) => card.cardId === "BT24-034")).toBe(trashesHand);
      expect(s.state.memory).toBe(3);
      expect(s.state.turnSeat).toBe(0);
    } finally {
      await finishTurnLoop({ setup: s, loop });
    }
  },
);
