import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD06-07";
const blackLevel3 = "BT2-052";
const mamemon = "BT6-063";
const mutant = "BT2-042";
const vanilla = "BT1-009";
const vanillaLevel5 = "BT1-020";

async function playThundermon(otherHandCard: string) {
  const s = setupEngine(
    { 0: { hand: [{ card: cardId, as: "played" }, otherHandCard], deck: [vanilla, vanilla, vanilla] } },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 5;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("played").instanceId })).toEqual({ ok: true });
  await settle(() => s.state.players[0]!.battleArea.length === 1);
  await drainMicrotasks(40);
  return s.state.players[0]!;
}

describe("BD06-07 Thundermon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "BD06",
      nameEn: "Thundermon",
      colors: ["Black"],
      kinds: ["Digimon"],
      level: 4,
      playCost: 4,
      dp: 3000,
      evoCosts: [{ color: "Black", level: 3, memoryCost: 2 }],
      types: ["Mutant"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it.each([mamemon, mutant])("trashes %s from the hand to draw 2 when played", async (material) => {
    const player = await playThundermon(material);
    expect(player.trash.map((card) => card.cardId)).toEqual([material]);
    expect(player.hand.map((card) => card.cardId)).toEqual([vanilla, vanilla]);
  });

  it("does not draw without a Mamemon or Mutant card to trash", async () => {
    const player = await playThundermon(vanillaLevel5);
    expect(player.trash).toHaveLength(0);
    expect(player.hand.map((card) => card.cardId)).toEqual([vanillaLevel5]);
    expect(player.deck).toHaveLength(3);
  });

  it("trashes a matching card to draw 2 when digivolving", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: blackLevel3, as: "base" }],
          hand: [{ card: cardId, as: "evolving" }, mutant],
          deck: [vanilla, vanilla, vanilla, vanilla],
        },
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
    await settle(() => s.perm("base").topCard.instanceId === s.inst("evolving").instanceId);
    await drainMicrotasks(40);
    expect(s.state.players[0]!.trash.map((card) => card.cardId)).toEqual([mutant]);
    expect(s.state.players[0]!.hand).toHaveLength(3);
  });

  it("is also treated as Mamemon", async () => {
    const s = setupEngine({ 0: { battleArea: [{ card: cardId, as: "thundermon" }] } });
    await s.ready();
    expect(observe(s.engine).effectiveNames(s.perm("thundermon"))).toEqual(
      expect.arrayContaining(["thundermon", "mamemon"]),
    );
  });

  it("gives Reboot to its host only as a digivolution card", async () => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: vanillaLevel5, as: "host", under: [cardId] },
          { card: cardId, as: "top" },
        ],
      },
    });
    await s.ready();
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Reboot")).toBe(true);
    expect(observe(s.engine).hasKeyword(s.perm("top"), "Reboot")).toBe(false);
  });
});
