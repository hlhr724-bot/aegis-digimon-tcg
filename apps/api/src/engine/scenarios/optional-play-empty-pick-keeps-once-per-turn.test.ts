import "#api/cards/index";
import { describe, expect, it } from "vitest";
import { advance } from "#api/engine/testkit/advance";
import { settle, settleAcrossTimers } from "#api/engine/testkit/harness";
import { setupScenario } from "#api/engine/testkit/scenario";
import { observe } from "#api/engine/testkit/observe";
import fixture, {
  mainActivationFixture,
} from "#api/engine/scenarios/optional-play-empty-pick-keeps-once-per-turn.fixture";

describe("optional play with an empty pick", () => {
  it("keeps Examon's once-per-turn battle-win play available for the next security battle", async () => {
    const s = setupScenario(fixture, { autoAcceptOptional: true });
    const loop = s.engine.startTurnLoop();
    const countBattleWinTriggers = () =>
      s.events.filter((event) => event.kind === "effectTriggered" && event.timing === "whenBattleWon").length;
    try {
      await advance(s.engine).waitForMainPhase(0);
      expect(
        s.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: s.perm("examon").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });

      for (const instanceIds of [[], [s.inst("wingdramon").instanceId]]) {
        await settleAcrossTimers(() => s.state.pendingDecision?.kind === "selectCards");
        expect(countBattleWinTriggers()).toBe(0);
        const request = s.decisions.at(-1)!.req;
        expect(request.sourceCardId).toBe("EX13-045");
        expect(request.options).toMatchObject({ candidateInstanceIds: [s.inst("wingdramon").instanceId] });
        expect(
          s.engine.applyIntent(0, {
            type: "respondDecision",
            decisionId: request.decisionId,
            response: { kind: "selectCards", instanceIds },
          }),
        ).toEqual({ ok: true });
      }

      await settle(() => s.state.combatWindow === undefined && s.state.pendingDecision === undefined);
      expect(countBattleWinTriggers()).toBe(1);
      expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.cardId)).toEqual([
        "EX13-045",
        "EX13-021",
      ]);
      expect(s.state.players[0]!.hand.map((card) => card.cardId)).not.toContain("EX13-021");
    } finally {
      s.engine.applyIntent(1, { type: "surrender" });
      await loop;
    }
  });

  it("keeps BaoHuckmon's once-per-turn [Main] play available after backing out of the pick", async () => {
    const s = setupScenario(mainActivationFixture, { autoAcceptOptional: true });
    const loop = s.engine.startTurnLoop();
    const activate = () => {
      const source = s.perm("baohuckmon");
      const entry = observe(s.engine)
        .activatableEffects(source)
        .find(({ instanceId }) => instanceId === source.topCard.instanceId);
      expect(entry).toBeDefined();
      expect(
        s.engine.applyIntent(0, {
          type: "activateEffect",
          sourceInstanceId: source.topCard.instanceId,
          effectKey: entry!.effectKey,
        }),
      ).toEqual({ ok: true });
    };
    try {
      await advance(s.engine).waitForMainPhase(0);
      for (const attempt of [1, 2]) {
        activate();
        await settleAcrossTimers(() => s.state.pendingDecision?.kind === "selectCards");
        const request = s.decisions.at(-1)!.req;
        expect(request.sourceCardId).toBe("BT20-013");
        expect(
          s.engine.applyIntent(0, {
            type: "respondDecision",
            decisionId: request.decisionId,
            response: { kind: "selectCards", instanceIds: attempt === 1 ? [] : [s.inst("sistermon").instanceId] },
          }),
        ).toEqual({ ok: true });
        await settle(() => s.state.pendingDecision === undefined);
      }
      expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.cardId)).toEqual([
        "BT20-013",
        "BT10-085",
      ]);
      expect(s.state.memory).toBe(3);
    } finally {
      s.engine.applyIntent(1, { type: "surrender" });
      await loop;
    }
  });
});
