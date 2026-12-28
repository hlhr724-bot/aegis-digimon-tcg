import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "ED01-07";
const purpleLevel4 = "BT3-083";
const retaliationDigimon = "BT2-074";
const vanillaLevel3 = "BT1-009";
const vanillaLevel4 = "BT1-019";
const vanillaLevel5 = "BT1-020";

type DigivolveParams = { handCard: string; decline?: boolean };

async function digivolveIntoPhantomon({ handCard, decline = false }: DigivolveParams) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: purpleLevel4, as: "base" }],
        hand: [{ card: cardId, as: "evolving" }, handCard],
        deck: [vanillaLevel3],
      },
      1: { battleArea: [vanillaLevel5, vanillaLevel4] },
    },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true },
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
  return {
    trash: s.state.players[0]!.trash.map((card) => card.cardId),
    opponentField: s.state.players[1]!.battleArea.map((permanent) => permanent.topCard.cardId),
  };
}

describe("ED01-07 Phantomon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "ED01",
      nameEn: "Phantomon",
      colors: ["Purple"],
      kinds: ["Digimon"],
      level: 5,
      playCost: 7,
      dp: 7000,
      evoCosts: [{ color: "Purple", level: 4, memoryCost: 3 }],
      types: ["Ghost"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("trashes a Retaliation Digimon card to delete a level 4 or lower Digimon", async () => {
    expect(await digivolveIntoPhantomon({ handCard: retaliationDigimon })).toEqual({
      trash: [retaliationDigimon],
      opponentField: [vanillaLevel5],
    });
  });

  it("deletes nothing when declined or without a Retaliation Digimon card in hand", async () => {
    const untouched = { trash: [], opponentField: [vanillaLevel5, vanillaLevel4] };
    expect(await digivolveIntoPhantomon({ handCard: retaliationDigimon, decline: true })).toEqual(untouched);
    expect(await digivolveIntoPhantomon({ handCard: vanillaLevel4 })).toEqual(untouched);
  });

  it.each([
    { turnSeat: 0 as const, hasRush: true },
    { turnSeat: 1 as const, hasRush: false },
  ])("sets Rush on Retaliation Digimon to $hasRush on seat $turnSeat's turn", async ({ turnSeat, hasRush }) => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: vanillaLevel5, as: "host", under: [cardId] },
          { card: retaliationDigimon, as: "retaliation" },
        ],
      },
    });
    s.state.turnSeat = turnSeat;
    await s.ready();
    expect(observe(s.engine).hasKeyword(s.perm("retaliation"), "Rush")).toBe(hasRush);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Rush")).toBe(false);
  });
});
