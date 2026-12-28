import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD06-08";
const blackLevel5 = "BT5-066";
const bigMamemon = "BT6-063";
const thundermon = "BD06-07";
const banchoMamemon = "BT8-068";
const mutant = "BT2-042";
const vanilla = "BT1-009";

async function digivolveIntoPrinceMamemon(revealed: string[]) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: blackLevel5, as: "base" }],
        hand: [{ card: cardId, as: "evolving" }],
        deck: [vanilla, ...revealed, vanilla],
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
  return s;
}

describe("BD06-08 PrinceMamemon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "BD06",
      nameEn: "PrinceMamemon",
      colors: ["Black"],
      kinds: ["Digimon"],
      level: 6,
      playCost: 11,
      dp: 12000,
      evoCosts: [{ color: "Black", level: 5, memoryCost: 4 }],
      types: ["Mutant"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it.each([bigMamemon, thundermon])("plays a revealed %s for free and trashes the rest", async (played) => {
    const s = await digivolveIntoPrinceMamemon([vanilla, played, mutant]);
    const player = s.state.players[0]!;
    expect(player.battleArea.map((permanent) => permanent.topCard.cardId)).toEqual([cardId, played]);
    expect(player.trash.map((card) => card.cardId).toSorted()).toEqual([vanilla, mutant].toSorted());
    expect(player.deck).toHaveLength(1);
    expect(s.state.memory).toBe(1);
  });

  it("trashes all 3 cards when none is a Mamemon with a play cost of 8 or lower", async () => {
    const s = await digivolveIntoPrinceMamemon([banchoMamemon, mutant, vanilla]);
    const player = s.state.players[0]!;
    expect(player.battleArea).toHaveLength(1);
    expect(player.trash).toHaveLength(3);
    expect(player.deck).toHaveLength(1);
  });

  it.each([
    { turnSeat: 0 as const, hasBlocker: false },
    { turnSeat: 1 as const, hasBlocker: true },
  ])("sets Blocker on Mamemon and Mutant Digimon to $hasBlocker on seat $turnSeat's turn", async (example) => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: cardId, as: "prince" },
          { card: bigMamemon, as: "mamemon" },
          { card: mutant, as: "mutant" },
          { card: vanilla, as: "vanilla" },
        ],
      },
      1: { battleArea: [{ card: mutant, as: "opponent" }] },
    });
    s.state.turnSeat = example.turnSeat;
    await s.ready();
    for (const alias of ["prince", "mamemon", "mutant"]) {
      expect(observe(s.engine).hasKeyword(s.perm(alias), "Blocker")).toBe(example.hasBlocker);
    }
    expect(observe(s.engine).hasKeyword(s.perm("vanilla"), "Blocker")).toBe(false);
    expect(observe(s.engine).hasKeyword(s.perm("opponent"), "Blocker")).toBe(false);
  });
});
