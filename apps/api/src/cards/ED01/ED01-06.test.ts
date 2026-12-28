import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, setupEngine } from "#api/engine/testkit/harness";
import "#api/cards/index";

const cardId = "ED01-06";
const bigMamemon = "BT6-063";
const mutant = "BT2-042";
const vanillaLevel3 = "BT1-009";
const vanillaLevel4 = "BT1-019";

describe("ED01-06 Mamemon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "ED01",
      nameEn: "Mamemon",
      colors: ["Black"],
      kinds: ["Digimon"],
      level: 5,
      playCost: 6,
      dp: 6000,
      evoCosts: [{ color: "Black", level: 4, memoryCost: 3 }],
      forms: ["Ultimate"],
      types: ["Mutant"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("De-Digivolves 1 of the opponent's Digimon by 1 when deleted", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: cardId, as: "mamemon" }] },
        1: { battleArea: [{ card: vanillaLevel4, as: "target", under: [vanillaLevel3] }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    await s.ready();
    await advance(s.engine).verb.deletePermanent([s.perm("mamemon").permanentId]);
    await drainMicrotasks(40);
    expect(s.perm("target").topCard.cardId).toBe(vanillaLevel3);
    expect(s.state.players[1]!.trash.map((card) => card.cardId)).toEqual([vanillaLevel4]);
  });

  it.each([
    { turnSeat: 0 as const, bonus: 0 },
    { turnSeat: 1 as const, bonus: 1000 },
  ])("gives Mamemon and Mutant Digimon +$bonus DP on seat $turnSeat's turn", async ({ turnSeat, bonus }) => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: bigMamemon, as: "mamemon" },
          { card: mutant, as: "mutant" },
          { card: vanillaLevel4, as: "host", under: [cardId] },
        ],
      },
      1: { battleArea: [{ card: mutant, as: "opponent" }] },
    });
    s.state.turnSeat = turnSeat;
    await s.ready();
    const mutantDP = getCardDefinition(mutant)!.dp!;
    expect(s.perm("mamemon").currentDP).toBe(10000 + bonus);
    expect(s.perm("mutant").currentDP).toBe(mutantDP + bonus);
    expect(s.perm("host").currentDP).toBe(6000);
    expect(s.perm("opponent").currentDP).toBe(mutantDP);
  });
});
