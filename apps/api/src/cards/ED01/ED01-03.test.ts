import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { attackPlayer } from "#api/engine/testkit/attackPlayer";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "ED01-03";
const yellowLevel5 = "BT1-059";
const archangelWithAttackEffect = "EX1-029";
const archangelWithInheritedAttackEffectOnly = "BD01-08";
const archangelWithDebuffAttackEffect = "EX1-030";
const archangelWithTwoAttackEffects = "EX12-044";
const opponentLevel6 = "BT2-064";
const wizardWithAttackEffect = "BD05-07";
const vanilla = "BT1-009";

async function digivolveIntoDominimon(under: string[]) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: yellowLevel5, as: "base", under }],
        hand: [{ card: cardId, as: "evolving" }],
        deck: [vanilla, vanilla, vanilla],
        security: [vanilla, vanilla, vanilla],
      },
      1: { battleArea: [{ card: vanilla, as: "opponent" }], security: [vanilla, vanilla] },
    },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 8;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("base").permanentId,
      instanceId: s.inst("evolving").instanceId,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("base").topCard.instanceId === s.inst("evolving").instanceId);
  await drainMicrotasks(40);
  return s;
}

async function attackWithDominimon(under: string[]) {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: cardId, as: "dominimon", under }], security: [vanilla, vanilla, vanilla] },
      1: { security: [vanilla, vanilla] },
    },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 0;
  await s.ready();
  await attackPlayer({ setup: s, seat: 0, attacker: s.perm("dominimon") });
  return s;
}

describe("ED01-03 Dominimon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "ED01",
      nameEn: "Dominimon",
      colors: ["Yellow"],
      kinds: ["Digimon"],
      level: 6,
      playCost: 12,
      dp: 12000,
      evoCosts: [{ color: "Yellow", level: 5, memoryCost: 5 }],
      types: ["Dominion"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("recovers 1 when digivolving", async () => {
    const s = await digivolveIntoDominimon([]);
    expect(s.state.players[0]!.security).toHaveLength(4);
    expect(s.state.players[0]!.deck).toHaveLength(1);
    expect(s.perm("base").currentDP).toBe(12000);
  });

  it("uses an Archangel's When Attacking effect once per turn across digivolving and attacking", async () => {
    const s = await digivolveIntoDominimon([archangelWithAttackEffect]);
    expect(s.perm("base").currentDP).toBe(16000);

    await attackPlayer({ setup: s, seat: 0, attacker: s.perm("base") });
    expect(s.perm("base").currentDP).toBe(16000);
  });

  it("uses an Archangel's When Attacking effect when attacking", async () => {
    const s = await attackWithDominimon([archangelWithAttackEffect]);
    expect(s.perm("dominimon").currentDP).toBe(16000);
  });

  it.each([
    ["buff", 16000, 0],
    ["debuff", 12000, 3000],
  ] as const)("uses only the chosen Archangel's effect: %s", async (chosen, dominimonDP, opponentLoss) => {
    const preferInstanceIds: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            {
              card: cardId,
              as: "dominimon",
              under: [
                { card: archangelWithAttackEffect, as: "buff" },
                { card: archangelWithDebuffAttackEffect, as: "debuff" },
              ],
            },
          ],
          security: [vanilla, vanilla, vanilla],
        },
        1: { battleArea: [{ card: opponentLevel6, as: "opponent" }], security: [vanilla, vanilla] },
      },
      { autoSelectCards: true, autoAcceptOptional: true, preferInstanceIds },
    );
    preferInstanceIds.push(s.inst(chosen).instanceId);
    await s.ready();
    const opponentDP = s.perm("opponent").currentDP;
    await attackPlayer({ setup: s, seat: 0, attacker: s.perm("dominimon") });
    expect(s.perm("dominimon").currentDP).toBe(dominimonDP);
    expect(opponentDP - s.perm("opponent").currentDP).toBe(opponentLoss);
  });

  it.each([
    [0, 4000],
    [1, 0],
  ])("uses only When Attacking effect %i of an Archangel that has two", async (preferOptionIndex, opponentLoss) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: cardId, as: "dominimon", under: [archangelWithTwoAttackEffects] }],
          security: [vanilla, vanilla, vanilla],
        },
        1: { battleArea: [{ card: opponentLevel6, as: "opponent" }], security: [vanilla, vanilla] },
      },
      { autoSelectCards: true, autoAcceptOptional: true, autoChooseOption: true, preferOptionIndex },
    );
    await s.ready();
    const opponentDP = s.perm("opponent").currentDP;
    await attackPlayer({ setup: s, seat: 0, attacker: s.perm("dominimon") });
    const choices = s.decisions.filter(({ req }) => req.kind === "chooseOption");
    expect(choices).toHaveLength(1);
    expect(choices[0]!.req.options?.choices).toHaveLength(2);
    expect(opponentDP - s.perm("opponent").currentDP).toBe(opponentLoss);
  });

  it("does not use the effect of a card without the Archangel trait", async () => {
    const s = await attackWithDominimon([wizardWithAttackEffect]);
    expect(s.state.memory).toBe(0);
    expect(s.state.players[0]!.battleArea).toHaveLength(1);
  });

  it("does not use an Archangel's inherited When Attacking effect", async () => {
    const s = await digivolveIntoDominimon([archangelWithInheritedAttackEffectOnly]);
    expect(observe(s.engine).keywordAmount(s.perm("opponent"), "SecurityAttack")).toBe(0);
  });

  it("has the Angel trait as well as its printed trait", async () => {
    const s = setupEngine({ 0: { battleArea: [{ card: cardId, as: "dominimon" }] } });
    await s.ready();
    expect(observe(s.engine).hasEffectiveTrait(s.perm("dominimon"), "Angel")).toBe(true);
    expect(observe(s.engine).hasEffectiveTrait(s.perm("dominimon"), "Dominion")).toBe(true);
  });
});
