import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD07-04";
const yellowLevel4 = "ST3-06";
const yellowLevel3 = "ST3-02";
const yellowLevel5 = "BT1-057";
const redLevel3 = "BT1-009";
const target = "BT1-024";

async function digivolve(under: string[], hand: string[], decline = false) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: yellowLevel4, as: "host", under }],
        hand: [{ card: cardId, as: "evolving" }, ...hand],
        deck: [redLevel3],
      },
      1: { battleArea: [{ card: target, as: "target" }] },
    },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 3;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("host").permanentId,
      instanceId: s.inst("evolving").instanceId,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("host").topCard?.cardId === cardId && s.state.pendingDecision === undefined);
  await drainMicrotasks(60);
  return s;
}

function handIds(s: ReturnType<typeof setupEngine>) {
  return s.state.players[0]!.hand.map((card) => card.cardId).sort();
}

describe("BD07-04 Stefilmon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Stefilmon",
      level: 5,
      playCost: 7,
      dp: 6000,
      evoCosts: [{ color: "Yellow", level: 4, memoryCost: 3 }],
      types: ["Beastkin"],
      rarity: "U",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("places 2 yellow level 4 or lower Digimon at the bottom and gives -3000 DP for each", async () => {
    const s = await digivolve([], [yellowLevel3, "BT1-051", yellowLevel5, redLevel3]);

    expect(s.perm("host").stack).toHaveLength(3);
    expect(s.perm("host").stack.at(-1)!.cardId).toBe(yellowLevel4);
    expect(
      s
        .perm("host")
        .stack.slice(0, 2)
        .map((card) => card.cardId)
        .sort(),
    ).toEqual(["BT1-051", yellowLevel3]);
    expect(handIds(s)).toEqual([redLevel3, redLevel3, yellowLevel5].sort());
    expect(s.perm("target").currentDP).toBe(4000);
  });

  it("gives -3000 DP when it places only 1 card", async () => {
    const s = await digivolve([], [yellowLevel3]);

    expect(s.perm("host").stack).toHaveLength(2);
    expect(s.perm("target").currentDP).toBe(7000);
  });

  it("does nothing with 2 digivolution cards", async () => {
    const s = await digivolve([yellowLevel3], [yellowLevel3]);

    expect(s.perm("host").stack).toHaveLength(2);
    expect(s.perm("target").currentDP).toBe(10000);
  });

  it("gives no DP reduction when you decline the placement", async () => {
    const s = await digivolve([], [yellowLevel3], true);

    expect(s.perm("host").stack).toHaveLength(1);
    expect(s.perm("target").currentDP).toBe(10000);
  });

  it.each([
    [cardId, 1],
    [yellowLevel5, 0],
  ])("grants Security Attack when Digi-Burst trashes %s: %i", async (source, amount) => {
    const s = setupEngine(
      { 0: { battleArea: [{ card: "BD07-05", as: "host", under: [yellowLevel3, source] }] } },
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

    expect(observe(s.engine).keywordAmount(s.perm("host"), "SecurityAttack")).toBe(amount);
  });
});
