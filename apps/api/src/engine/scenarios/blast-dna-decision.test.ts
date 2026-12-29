import { fixtureInstanceId } from "../scenario/references.js";
import fixtureBlastDnaDecision from "./blast-dna-decision.fixture.js";
import { Phase } from "@aegis/shared";
import { expect, it } from "vitest";
import "../../cards/BT17/BT17-078.js";
import "../../cards/BT5/BT5-031.js";
import "../../cards/AD1/AD1-004.js";
import "../../cards/AD1/AD1-014.js";
import "../../cards/BT10/BT10-008.js";
import { layScenarioFixture } from "../scenario/fixture.js";
import { BLUE_DECK, RED_DECK } from "../testDecks.js";
import { advance } from "../testkit/advance.js";
import { setupEngine, settle, drainMicrotasks } from "../testkit/harness.js";

it.each([false, true])(
  "arena hands off Counter to normal effect targets (return bystander %s)",
  async (returnBystander) => {
    const s = setupEngine({ 0: {}, 1: {} }, { autoDeclineOptional: true });
    const scenario = {
      ...fixtureBlastDnaDecision,
      board: {
        ...fixtureBlastDnaDecision.board,
        "1": {
          ...fixtureBlastDnaDecision.board["1"],
          battleArea: [
            ...(fixtureBlastDnaDecision.board["1"].battleArea ?? []),
            {
              card: "BT1-015",
              as: "opponent-bystander",
              top: { card: "BT1-015", as: "opponent-card-bystander-card" },
              dp: 4000,
              placedByEffect: false,
            },
          ],
        },
      },
    };
    layScenarioFixture(s.state, scenario, [BLUE_DECK, RED_DECK], true);
    s.engine.startTurnLoop();
    try {
      await settle(() => s.state.phase === Phase.Breeding);
      expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
      await advance(s.engine).waitForMainPhase(0);
      expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
      await settle(() => s.state.turnSeat === 1 && s.state.phase === Phase.Breeding);
      expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
      await advance(s.engine).waitForMainPhase(1);
      const attacker = s.state.players[1]!.battleArea[0]!;
      const bystander = s.state.players[1]!.battleArea[1]!;
      expect(
        s.engine.applyIntent(1, {
          type: "attack",
          attackerPermanentId: attacker.permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await drainMicrotasks(500);
      if (s.engine.combat.hasOpenBlockWindow)
        expect(s.engine.applyIntent(0, { type: "declineBlock" })).toEqual({ ok: true });
      await settle(() => s.state.combatWindow?.kind === "counter");
      const choices = JSON.parse(s.state.combatWindow!.eligibleCountersJson) as {
        instanceId: string;
        effectKey: string;
      }[];
      expect(choices).toHaveLength(3);
      const choice = choices.find((c) => c.effectKey.includes(JSON.stringify(fixtureInstanceId("metal-b-card"))))!;
      const intent = {
        type: "respondCounter" as const,
        sourceInstanceId: choice.instanceId,
        effectKey: choice.effectKey,
      };
      expect(s.engine.applyIntent(0, intent)).toEqual({ ok: true });
      await settle(() => s.state.pendingDecision !== undefined);
      expect(s.engine.applyIntent(0, intent)).toEqual({ ok: false, reason: "decision-pending" });
      const first = s.decisions.at(-1)!.req;
      expect(first.sourceCardId).toBe("BT17-078");
      expect(
        s.engine.applyIntent(0, {
          type: "respondDecision",
          decisionId: first.decisionId,
          response: {
            kind: "chooseTargets",
            instanceIds: [returnBystander ? bystander.permanentId : attacker.permanentId],
          },
        }),
      ).toEqual({ ok: true });
      await settle(() => !s.engine.counterResolutionInFlight && !s.state.pendingDecision);
      expect(s.state.players[1]!.battleArea).toHaveLength(0);
      const attackerDestination = returnBystander ? s.state.players[1]!.trash : s.state.players[1]!.deck;
      const bystanderDestination = returnBystander ? s.state.players[1]!.deck : s.state.players[1]!.trash;
      expect(attackerDestination.some((card) => card.instanceId === attacker.topCard.instanceId)).toBe(true);
      expect(bystanderDestination.some((card) => card.instanceId === bystander.topCard.instanceId)).toBe(true);
      expect(s.events.filter((e) => e.kind === "counterResolved")).toEqual([
        expect.objectContaining({ activated: true }),
      ]);
      expect(s.engine.applyIntent(0, intent).ok).toBe(false);
    } finally {
      s.engine.applyIntent(0, { type: "surrender" });
    }
  },
);
