import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD05-04";
const blackLevel5 = "BT2-060";
const metalGarurumon = "BT5-070";
const spareSource = "BT1-019";
const vanilla = "BT1-009";

async function digivolveWithDigiBurst(under: string[]) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: blackLevel5, as: "host", under }],
        hand: [{ card: metalGarurumon, as: "evolving" }],
        deck: [vanilla],
      },
      1: { battleArea: [{ card: vanilla, as: "target" }] },
    },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 5;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("host").permanentId,
      instanceId: s.inst("evolving").instanceId,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.state.players[1]!.battleArea.length === 0);
  await drainMicrotasks(40);
  return s;
}

describe("BD05-04 Gabumon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Gabumon",
      colors: ["Black"],
      kinds: ["Digimon"],
      level: 3,
      playCost: 3,
      dp: 2000,
      evoCosts: [{ color: "Black", level: 2, memoryCost: 0 }],
      types: ["Reptile"],
    });
    expect(getCardDefinition(cardId)!.effectText).toBeUndefined();
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("gives a Digimon Blocker until the opponent's turn ends when Digi-Burst trashes it", async () => {
    const s = await digivolveWithDigiBurst([cardId, spareSource]);

    expect(s.state.players[0]!.trash.some((card) => card.cardId === cardId)).toBe(true);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Blocker")).toBe(true);
    advance(s.engine).ledgers.continuous.sweep(s.state, "ownerTurnEnd", 0);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Blocker")).toBe(true);
    advance(s.engine).ledgers.continuous.sweep(s.state, "ownerTurnEnd", 1);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Blocker")).toBe(false);
  });

  it("gives nothing when Digi-Burst trashes other cards", async () => {
    const s = await digivolveWithDigiBurst([spareSource, spareSource]);

    expect(observe(s.engine).hasKeyword(s.perm("host"), "Blocker")).toBe(false);
  });
});
