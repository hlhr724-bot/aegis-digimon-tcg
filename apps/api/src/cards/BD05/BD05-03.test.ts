import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD05-03";
const greenLevel5 = "BT3-053";
const rafflesimon = "BT5-056";
const vegetation = "BT1-065";
const fairy = "BT1-047";
const vanilla = "BT1-009";
const spareSource = "BT1-019";

async function digivolveIntoLotosmon(deck: string[]) {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: greenLevel5, as: "base" }], hand: [{ card: cardId, as: "evolving" }], deck },
    },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 5;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("base").permanentId,
      instanceId: s.inst("evolving").instanceId,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("base").topCard.cardId === cardId);
  await drainMicrotasks(40);
  return s.state.players[0]!;
}

async function getRafflesimonCost(base: string) {
  const s = setupEngine({
    0: { battleArea: [{ card: base, as: "base" }], hand: [{ card: rafflesimon, as: "evolving" }], deck: [vanilla] },
  });
  s.state.memory = 5;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("base").permanentId,
      instanceId: s.inst("evolving").instanceId,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("base").topCard.cardId === rafflesimon);
  await drainMicrotasks(20);
  return 5 - s.state.memory;
}

async function digiBurstWithRafflesimon(under: string[]) {
  const s = setupEngine(
    { 0: { battleArea: [{ card: rafflesimon, as: "host", under }] } },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  await s.ready();
  const [effect] = observe(s.engine).activatableEffects(s.perm("host"));
  expect(
    s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.perm("host").topCard.instanceId,
      effectKey: effect!.effectKey,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("host").stack.length === 0);
  await drainMicrotasks(40);
  return s;
}

describe("BD05-03 Lotosmon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Lotosmon",
      colors: ["Green"],
      kinds: ["Digimon"],
      level: 6,
      playCost: 11,
      dp: 11000,
      evoCosts: [{ color: "Green", level: 5, memoryCost: 3 }],
      types: ["Fairy"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it.each([vegetation, fairy])("adds %s from the top 3 cards and puts the rest at the bottom", async (match) => {
    const player = await digivolveIntoLotosmon([vanilla, vanilla, match, spareSource, spareSource]);

    expect(player.hand.filter((card) => card.cardId === match)).toHaveLength(1);
    expect(player.deck).toHaveLength(3);
    expect(player.trash).toHaveLength(0);
  });

  it("adds nothing when no revealed Digimon has either trait", async () => {
    const player = await digivolveIntoLotosmon([vanilla, vanilla, vanilla, vanilla, vegetation]);

    expect(player.hand.some((card) => card.cardId === vegetation)).toBe(false);
    expect(player.deck).toHaveLength(4);
  });

  it("digivolves into Rafflesimon for 1 less than from a level 5", async () => {
    expect(await getRafflesimonCost(greenLevel5)).toBe(3);
    expect(await getRafflesimonCost(cardId)).toBe(0);
  });

  it("gives a Digimon Security A. +1 for the turn when Digi-Burst trashes it", async () => {
    const s = await digiBurstWithRafflesimon([cardId, spareSource]);

    expect(observe(s.engine).keywordAmount(s.perm("host"), "SecurityAttack")).toBe(1);
    advance(s.engine).ledgers.continuous.sweep(s.state, "eachTurnEnd", 0);
    expect(observe(s.engine).keywordAmount(s.perm("host"), "SecurityAttack")).toBe(0);
  });

  it("gives nothing when Digi-Burst trashes other cards", async () => {
    const s = await digiBurstWithRafflesimon([spareSource, spareSource]);

    expect(observe(s.engine).keywordAmount(s.perm("host"), "SecurityAttack")).toBe(0);
  });
});
