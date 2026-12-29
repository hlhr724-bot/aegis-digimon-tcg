import "#api/cards/index";
import { expect, it } from "vitest";
import fixture from "#api/engine/scenarios/execute-battle-arrival-order.fixture";
import { advance } from "#api/engine/testkit/advance";
import { finishTurnLoop } from "#api/engine/testkit/finishTurnLoop";
import { setupScenario } from "#api/engine/testkit/scenario";

it.each(["EX12-047", "EX12-063", "EX12-065"])(
  "lets %s resolve first among the four simultaneous effects after an Execute battle",
  async (first) => {
    const preferInstanceIds: string[] = [];
    const s = setupScenario(fixture, {
      autoAcceptOptional: true,
      autoSelectCards: true,
      autoChooseOption: true,
      preferInstanceIds,
      preferTriggerKeys: [first],
      declinePrompts: ["By deleting 1 of your Digimon"],
    });
    await s.ready();
    preferInstanceIds.push(
      s.perm("defender").permanentId,
      s.inst("firstDiscard").instanceId,
      s.inst("secondDiscard").instanceId,
    );
    const loop = s.engine.startTurnLoop();
    try {
      await advance(s.engine).waitForMainPhase(0);
      expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
      await advance(s.engine).waitForMainPhase(1);
      const order = s.decisions.find(
        ({ req }) => req.kind === "orderTriggers" && req.options?.triggerCardIds?.includes("EX12-063"),
      );
      const expected = ["EX12-047", "EX12-063", "EX12-063", "EX12-065"];
      expect(order?.req.options?.triggerCardIds?.toSorted()).toEqual(expected);
      const triggers = s.events.flatMap((event) =>
        event.kind === "effectTriggered" &&
        ((event.sourceCardId === "EX12-063" && event.timing === "OnDestroyedAnyone") ||
          (["EX12-047", "EX12-065"].includes(event.sourceCardId) && event.timing === "OnPlay"))
          ? [event.sourceCardId]
          : [],
      );
      expect(triggers[0]).toBe(first);
      expect(triggers.toSorted()).toEqual(expected);
      expect(s.state.turnSeat).toBe(1);
      expect(s.state.memory).toBe(3);
      expect(s.state.players[0]!.trash.filter((card) => card.cardId === "EX12-070")).toHaveLength(2);
      expect(s.state.players[0]!.battleArea.map((perm) => perm.topCard.cardId)).toEqual(
        expect.arrayContaining(["EX12-047", "EX12-065"]),
      );
      expect(s.state.players[1]!.battleArea).toHaveLength(0);
      expect(s.state.pendingDecision).toBeUndefined();
    } finally {
      await finishTurnLoop({ setup: s, loop });
    }
  },
);
