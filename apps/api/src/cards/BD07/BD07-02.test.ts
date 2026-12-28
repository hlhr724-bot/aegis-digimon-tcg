import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD07-02";
const filmon = "BD07-03";
const kogaKurusu = "BD07-08";
const beastkin = "BD07-04";
const mysteriousBeast = "ST6-07";
const redLevel3 = "BT1-009";
const levelFiveTarget = "BT1-024";

async function playWithDeck(deck: string[]) {
  const s = setupEngine(
    { 0: { hand: [{ card: cardId, as: "herissmon" }], deck } },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 3;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("herissmon").instanceId })).toEqual({
    ok: true,
  });
  await settle(() => s.state.players[0]!.battleArea.length === 1 && s.state.pendingDecision === undefined);
  await drainMicrotasks(60);
  const player = s.state.players[0]!;
  return { hand: player.hand.map((card) => card.cardId).sort(), deck: player.deck.map((card) => card.cardId) };
}

async function digiBurst(under: string[]) {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: filmon, as: "host", under }] },
      1: { battleArea: [{ card: levelFiveTarget, as: "target" }] },
    },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm("host").topCard!.instanceId,
      effectKey: observe(s.engine).activatableEffects(s.perm("host"))[0]!.effectKey,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("host").stack.length === 0);
  await drainMicrotasks(40);
  return s.perm("target").currentDP;
}

describe("BD07-02 Herissmon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Herissmon",
      colors: ["Yellow"],
      level: 3,
      playCost: 3,
      dp: 1000,
      evoCosts: [{ color: "Yellow", level: 2, memoryCost: 0 }],
      types: ["Mammal"],
      rarity: "R",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it.each([beastkin, mysteriousBeast, cardId])(
    "adds [Koga Kurusu] and %s from the top 3 cards and returns the rest to the bottom",
    async (digimon) => {
      const result = await playWithDeck([digimon, kogaKurusu, redLevel3, levelFiveTarget]);

      expect(result.hand).toEqual([digimon, kogaKurusu].sort());
      expect(result.deck).toEqual([levelFiveTarget, redLevel3]);
    },
  );

  it("adds nothing when no revealed card matches", async () => {
    const result = await playWithDeck([redLevel3, redLevel3, redLevel3, kogaKurusu]);

    expect(result.hand).toEqual([]);
    expect(result.deck).toEqual([kogaKurusu, redLevel3, redLevel3, redLevel3]);
  });

  it("gives -2000 DP only when Digi-Burst trashes it", async () => {
    expect(await digiBurst([cardId, "ST3-02"])).toBe(8000);
    expect(await digiBurst(["ST3-02", "ST3-02"])).toBe(10000);
  });
});
