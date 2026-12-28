import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine, type SetupEngineOptions } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD07-08";
const filmon = "BD07-03";
const plainYellowLevel5 = "BT1-057";
const yellowLevel3 = "ST3-02";
const yellowLevel5 = "BT1-059";
const redLevel3 = "BT1-009";

async function memoryAtMainPhaseWith(digimon: string) {
  const s = setupEngine({
    0: {
      battleArea: [
        { card: cardId, as: "koga" },
        { card: digimon, as: "digimon" },
      ],
      deck: [redLevel3, redLevel3],
    },
  });
  s.state.memory = 3;
  await s.ready();
  const turn = s.engine.runOneTurn();
  await advance(s.engine).waitForMainPhase(0);
  await drainMicrotasks(20);
  const memory = s.state.memory;
  advance(s.engine).endMainPhaseIfOpen(0);
  await turn;
  return memory;
}

async function activateMain(
  host: string,
  hand: string[],
  optionalAnswer: SetupEngineOptions = { autoAcceptOptional: true },
) {
  const s = setupEngine(
    {
      0: {
        battleArea: [
          { card: cardId, as: "koga" },
          { card: host, as: "host", under: [redLevel3] },
        ],
        hand,
      },
    },
    { autoSelectCards: true, ...optionalAnswer },
  );
  await s.ready();
  const effect = observe(s.engine).activatableEffects(s.perm("koga"))[0];
  if (effect !== undefined) {
    s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm("koga").topCard!.instanceId,
      effectKey: effect.effectKey,
    });
  }
  await drainMicrotasks(80);
  return s;
}

describe("BD07-08 Koga Kurusu", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Koga Kurusu",
      colors: ["Yellow"],
      kinds: ["Tamer"],
      playCost: 3,
      types: ["ALYSION"],
      rarity: "U",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it.each([
    ["BD07-02", 4],
    [filmon, 4],
    ["ST6-07", 4],
    [plainYellowLevel5, 3],
  ])("starts the main phase beside %s with %i memory", async (digimon, memory) => {
    expect(await memoryAtMainPhaseWith(digimon)).toBe(memory);
  });

  it("suspends to place a yellow level 4 or lower Digimon under a yellow Digi-Burst Digimon", async () => {
    const s = await activateMain(filmon, [yellowLevel5, redLevel3, yellowLevel3]);

    expect(s.perm("koga").isSuspended).toBe(true);
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual([yellowLevel3, redLevel3]);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual([yellowLevel5, redLevel3]);
  });

  it.each([
    ["a yellow Digimon without Digi-Burst in its text", plainYellowLevel5],
    ["a non-yellow Digimon with Digi-Burst in its text", "ST6-13"],
  ])("places nothing under %s", async (_label, host) => {
    const s = await activateMain(host, [yellowLevel3]);

    expect(s.perm("host").stack).toHaveLength(1);
    expect(s.state.players[0]!.hand).toHaveLength(1);
  });

  it("neither suspends nor places a card when its owner declines", async () => {
    const s = await activateMain(filmon, [yellowLevel3], { autoDeclineOptional: true });

    expect(s.decisions.filter(({ req }) => req.kind === "optional")).toHaveLength(1);
    expect(s.perm("koga").isSuspended).toBe(false);
    expect(s.perm("host").stack.map((card) => card.cardId)).toEqual([redLevel3]);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual([yellowLevel3]);
  });

  it("activates only once per turn", async () => {
    const s = await activateMain(filmon, [yellowLevel3, yellowLevel3]);
    await advance(s.engine).verb.unsuspend([s.perm("koga").permanentId]);

    expect(observe(s.engine).activatableEffects(s.perm("koga"))).toEqual([]);
  });

  it("plays itself from security without paying the cost", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: redLevel3, as: "attacker" }] },
        1: { security: [cardId] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    await s.ready();
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: s.perm("attacker").permanentId,
      target: { kind: "player" },
    });
    await settle(() => s.state.players[1]!.battleArea.length === 1);

    expect(s.state.players[1]!.battleArea[0]!.topCard!.cardId).toBe(cardId);
  });
});
