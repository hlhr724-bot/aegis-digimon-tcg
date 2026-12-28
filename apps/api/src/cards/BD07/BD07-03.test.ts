import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD07-03";
const kogaKurusu = "BD07-08";
const spareSource = "ST3-02";
const yellowLevel6 = "BD07-05";
const target = "BT1-024";

type BurstParams = { under: string[]; tamerInPlay?: boolean; host?: string; decline?: boolean };

async function digiBurst({ under, tamerInPlay = false, host = cardId, decline = false }: BurstParams) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: host, as: "host", under }, ...(tamerInPlay ? [{ card: kogaKurusu, as: "tamer" }] : [])],
        hand: [{ card: kogaKurusu, as: "handTamer" }],
      },
      1: { battleArea: [{ card: target, as: "target" }] },
    },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 3;
  await s.ready();
  const effect = observe(s.engine).activatableEffects(s.perm("host"))[0];
  if (effect !== undefined) {
    s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm("host").topCard!.instanceId,
      effectKey: effect.effectKey,
    });
  }
  await settle(() => s.state.pendingDecision === undefined);
  await drainMicrotasks(60);
  return s;
}

describe("BD07-03 Filmon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Filmon",
      level: 4,
      playCost: 6,
      dp: 4000,
      evoCosts: [{ color: "Yellow", level: 3, memoryCost: 2 }],
      types: ["Beastkin"],
      rarity: "C",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("trashes 2 digivolution cards to play [Koga Kurusu] from the hand for free", async () => {
    const s = await digiBurst({ under: [spareSource, spareSource, spareSource] });

    expect(s.perm("host").stack).toHaveLength(1);
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard!.cardId)).toEqual([cardId, kogaKurusu]);
    expect(s.state.players[0]!.hand).toHaveLength(0);
    expect(s.state.memory).toBe(3);
  });

  it("does not play a second [Koga Kurusu] but still pays Digi-Burst", async () => {
    const s = await digiBurst({ under: [spareSource, spareSource], tamerInPlay: true });

    expect(s.perm("host").stack).toHaveLength(0);
    expect(s.state.players[0]!.hand).toHaveLength(1);
  });

  it("does nothing with fewer than 2 digivolution cards", async () => {
    const s = await digiBurst({ under: [spareSource] });

    expect(s.perm("host").stack).toHaveLength(1);
    expect(s.state.players[0]!.hand).toHaveLength(1);
    expect(s.state.players[0]!.battleArea).toHaveLength(1);
  });

  it("lets you decline the free play", async () => {
    const s = await digiBurst({ under: [spareSource, spareSource], decline: true });

    expect(s.perm("host").stack).toHaveLength(0);
    expect(s.state.players[0]!.hand).toHaveLength(1);
  });

  it("gives -2000 DP when Digi-Burst trashes it", async () => {
    const withFilmon = await digiBurst({ under: [cardId, spareSource], host: yellowLevel6 });
    const withoutFilmon = await digiBurst({ under: [spareSource, spareSource], host: yellowLevel6 });

    expect(withFilmon.perm("target").currentDP).toBe(5000);
    expect(withoutFilmon.perm("target").currentDP).toBe(7000);
  });
});
