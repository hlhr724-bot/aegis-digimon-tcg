import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "ED01-04";
const greenLevel5 = "BT3-053";
const blackBoss = "BT8-068";
const greenLeomon = "BT4-061";
const greenVanillaLevel6 = "BT1-080";
const redLevel5 = "BT1-020";
const blackLevel6 = "BT2-064";
const vanilla = "BT1-009";
const blanc = "BT23-076";
const banchoLeomon = "BT23-036";

type DigivolveParams = { base?: string; into: string; opponent: string };

async function digivolve({ base = cardId, into, opponent }: DigivolveParams) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: base, as: "base" }],
        hand: [{ card: into, as: "evolving" }],
        deck: [vanilla, vanilla, vanilla],
      },
      1: { battleArea: [{ card: opponent, as: "opponent" }] },
    },
    { autoSelectCards: true, autoDeclineOptional: true },
  );
  s.state.memory = 5;
  await s.ready();
  const result = s.engine.applyIntent(0, {
    type: "digivolve",
    permanentId: s.perm("base").permanentId,
    instanceId: s.inst("evolving").instanceId,
  });
  if (result.ok) {
    await settle(() => s.perm("base").topCard.instanceId === s.inst("evolving").instanceId);
    await drainMicrotasks(40);
  }
  return { ok: result.ok, cost: 5 - s.state.memory };
}

describe("ED01-04 GrapLeomon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "ED01",
      nameEn: "GrapLeomon",
      colors: ["Green"],
      kinds: ["Digimon"],
      level: 5,
      playCost: 7,
      dp: 6000,
      evoCosts: [{ color: "Green", level: 4, memoryCost: 3 }],
      types: ["Beastkin"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("is also black on its owner's turn only", async () => {
    const s = setupEngine({ 0: { battleArea: [{ card: cardId, as: "grapleomon" }] } });
    await s.ready();
    expect(observe(s.engine).effectiveColors(s.perm("grapleomon"))).toEqual(["Green", "Black"]);

    const opponentTurn = setupEngine({ 0: { battleArea: [{ card: cardId, as: "grapleomon" }] } });
    opponentTurn.state.turnSeat = 1;
    await opponentTurn.ready();
    expect(observe(opponentTurn.engine).effectiveColors(opponentTurn.perm("grapleomon"))).toEqual(["Green"]);
  });

  it("can digivolve into a black card, unlike another green level 5", async () => {
    expect(await digivolve({ into: blackBoss, opponent: redLevel5 })).toEqual({ ok: true, cost: 3 });
    expect((await digivolve({ base: greenLevel5, into: blackBoss, opponent: redLevel5 })).ok).toBe(false);
  });

  it.each([blackBoss, greenLeomon])("digivolves into %s for 2 less against a level 6 Digimon", async (into) => {
    expect(await digivolve({ into, opponent: blackLevel6 })).toEqual({ ok: true, cost: 1 });
    expect(await digivolve({ into, opponent: redLevel5 })).toEqual({ ok: true, cost: 3 });
  });

  it.each([
    ["hand", 0],
    ["trash", 2],
  ] as const)("pays %s-origin effect digivolution into a Leomon with %i memory", async (zone, cost) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: cardId, as: "base" },
            { card: blanc, as: "blanc" },
          ],
          [zone]: [{ card: banchoLeomon, as: "evolving" }],
          deck: [vanilla, vanilla, vanilla],
        },
        1: { battleArea: [{ card: blackLevel6, as: "opponent" }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    s.state.memory = 5;
    await s.ready();
    await advance(s.engine).verb.suspend([s.perm("blanc").permanentId]);
    await settle(() => s.perm("base").topCard.instanceId === s.inst("evolving").instanceId);
    await drainMicrotasks(40);
    expect(5 - s.state.memory).toBe(cost);
  });

  it("does not reduce the cost for a card that is neither Leomon nor Boss", async () => {
    const reduced = await digivolve({ into: greenVanillaLevel6, opponent: blackLevel6 });
    const plain = await digivolve({ base: greenLevel5, into: greenVanillaLevel6, opponent: blackLevel6 });
    expect(reduced).toEqual(plain);
  });

  it("gives its inherited +1000 DP only to a Leomon or Boss host", async () => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: greenLeomon, as: "leomon", under: [cardId] },
          { card: greenLeomon, as: "leomonBaseline", under: [greenLevel5] },
          { card: blackBoss, as: "boss", under: [cardId] },
          { card: blackBoss, as: "bossBaseline", under: [greenLevel5] },
          { card: greenVanillaLevel6, as: "vanilla", under: [cardId] },
        ],
      },
    });
    await s.ready();
    expect(s.perm("leomon").currentDP).toBe(s.perm("leomonBaseline").currentDP + 1000);
    expect(s.perm("boss").currentDP).toBe(s.perm("bossBaseline").currentDP + 1000);
    expect(s.perm("vanilla").currentDP).toBe(12000);
  });
});
