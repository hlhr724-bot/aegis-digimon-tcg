import { Phase, type Intent, type IntentResult } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import "#api/cards/index";
import { BotPlayer } from "#api/bot/BotPlayer";
import type { ScenarioFixture } from "#api/engine/scenario/types";
import { prohibitedBreedingMoveSkipsBreedingWindow } from "#api/engine/scenarios/prohibited-breeding-move-skips-breeding-window.fixture";
import { advance } from "#api/engine/testkit/advance";
import { settle, type EngineSetup, type SetupEngineOptions } from "#api/engine/testkit/harness";
import { setupScenario } from "#api/engine/testkit/scenario";

const LIVE_MATCH_RULES: SetupEngineOptions = { keepTurnOpenWithoutActions: true, breedingHonorsMoveProhibition: true };
const RULES_BEFORE_PROHIBITION_CHECK: SetupEngineOptions = { keepTurnOpenWithoutActions: true };

type ScenarioParams = {
  fixture: ScenarioFixture;
  options: SetupEngineOptions;
  verify: (setup: EngineSetup) => Promise<void>;
};

async function withOpponentTurnAfterVolcanicdramon({ fixture, options, verify }: ScenarioParams): Promise<void> {
  const setup = setupScenario(fixture, options);
  const loop = setup.engine.startTurnLoop();
  try {
    await advance(setup.engine).waitForMainPhase(0);
    expect(
      setup.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: setup.perm("metalTyrannomon").permanentId,
        instanceId: setup.inst("volcanicdramon").instanceId,
      }),
    ).toEqual({ ok: true });
    await settle(() => setup.perm("metalTyrannomon").topCard.cardId === "EX7-014");
    expect(setup.state.memory).toBe(0);
    advance(setup.engine).endMainPhaseIfOpen(0);
    await settle(
      () => setup.state.turnSeat === 1 && (setup.engine.breeding.isOpen || setup.state.phase === Phase.Main),
    );
    await verify(setup);
  } finally {
    if (!setup.state.gameOver) {
      setup.engine.applyIntent(setup.state.turnSeat as 0 | 1, { type: "surrender" });
    }
    await loop;
  }
}

function moveRaisedDigimon(setup: EngineSetup): IntentResult {
  return setup.engine.applyIntent(1, {
    type: "moveFromBreeding",
    permanentId: setup.perm("raisedDigimon").permanentId,
  });
}

describe("breeding window under a move prohibition", () => {
  it("skips the breeding window when the only breeding action is a prohibited move", async () => {
    await withOpponentTurnAfterVolcanicdramon({
      fixture: prohibitedBreedingMoveSkipsBreedingWindow(),
      options: LIVE_MATCH_RULES,
      verify: async (setup) => {
        await advance(setup.engine).waitForMainPhase(1);
        expect(setup.engine.breeding.isOpen).toBe(false);
        expect(setup.state.phase).toBe(Phase.Main);
        expect(setup.state.memory).toBe(3);
        expect(moveRaisedDigimon(setup)).toEqual({ ok: false, reason: "wrong-phase" });
        expect(setup.state.players[1]!.breeding?.topCard.cardId).toBe("BT1-013");
        expect(setup.state.players[1]!.battleArea).toHaveLength(0);
      },
    });
  });

  it("still opens the breeding window for a Digimon above the prohibited DP", async () => {
    await withOpponentTurnAfterVolcanicdramon({
      fixture: prohibitedBreedingMoveSkipsBreedingWindow({ raisedCardId: "BT1-024" }),
      options: LIVE_MATCH_RULES,
      verify: async (setup) => {
        expect(setup.engine.breeding.isOpen).toBe(true);
        expect(moveRaisedDigimon(setup)).toEqual({ ok: true });
        await advance(setup.engine).waitForMainPhase(1);
        expect(setup.state.players[1]!.breeding).toBeUndefined();
        expect(setup.state.players[1]!.battleArea.map((permanent) => permanent.topCard.cardId)).toEqual(["BT1-024"]);
      },
    });
  });

  it("keeps the refusing breeding window for matches recorded without the rule", async () => {
    await withOpponentTurnAfterVolcanicdramon({
      fixture: prohibitedBreedingMoveSkipsBreedingWindow(),
      options: RULES_BEFORE_PROHIBITION_CHECK,
      verify: async (setup) => {
        expect(setup.engine.breeding.isOpen).toBe(true);
        expect(setup.state.phase).toBe(Phase.Breeding);
        expect(moveRaisedDigimon(setup)).toEqual({ ok: false, reason: "move-prohibited" });
        expect(setup.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
        await advance(setup.engine).waitForMainPhase(1);
        expect(setup.state.players[1]!.breeding?.topCard.cardId).toBe("BT1-013");
      },
    });
  });

  it("lets the bot leave a breeding window whose move the engine refuses", async () => {
    await withOpponentTurnAfterVolcanicdramon({
      fixture: prohibitedBreedingMoveSkipsBreedingWindow(),
      options: RULES_BEFORE_PROHIBITION_CHECK,
      verify: async (setup) => {
        const sent: { intent: Intent; result: IntentResult }[] = [];
        const bot = new BotPlayer(
          1,
          setup.state,
          (intent) => {
            const result = setup.engine.applyIntent(1, intent);
            sent.push({ intent, result });
            return result;
          },
          { thinkDelay: async () => {} },
        );
        try {
          expect(setup.engine.breeding.isOpen).toBe(true);
          bot.onEvent(setup.events.findLast((event) => event.kind === "phaseChanged")!);
          await settle(() => setup.state.turnSeat === 1 && setup.state.phase === Phase.Main);
          expect(sent.slice(0, 2)).toEqual([
            {
              intent: { type: "moveFromBreeding", permanentId: setup.perm("raisedDigimon").permanentId },
              result: { ok: false, reason: "move-prohibited" },
            },
            { intent: { type: "endPhase" }, result: { ok: true } },
          ]);
          expect(setup.state.players[1]!.breeding?.topCard.cardId).toBe("BT1-013");
        } finally {
          bot.dispose();
        }
      },
    });
  });
});
