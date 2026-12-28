import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD06-02";
const yellowLevel3 = "BT1-045";
const vanillaLevel3 = "BT1-009";
const vanillaLevel5 = "BT1-020";

type DigivolveParams = { security: string[]; decline?: boolean };

async function digivolveIntoWizardmon({ security, decline = false }: DigivolveParams) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: yellowLevel3, as: "base" }],
        hand: [{ card: cardId, as: "evolving" }],
        deck: [vanillaLevel3],
        security,
      },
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
  return s;
}

describe("BD06-02 Wizardmon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      set: "BD06",
      nameEn: "Wizardmon",
      colors: ["Yellow"],
      kinds: ["Digimon"],
      level: 4,
      playCost: 4,
      dp: 3000,
      evoCosts: [{ color: "Yellow", level: 3, memoryCost: 2 }],
      types: ["Wizard"],
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("adds the top security card to the hand to give Blocker until the opponent's turn ends", async () => {
    const s = await digivolveIntoWizardmon({ security: [vanillaLevel5, vanillaLevel3] });

    expect(s.state.players[0]!.security.map((card) => card.cardId)).toEqual([vanillaLevel3]);
    expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual([vanillaLevel3, vanillaLevel5]);
    expect(observe(s.engine).hasKeyword(s.perm("base"), "Blocker")).toBe(true);

    advance(s.engine).ledgers.continuous.sweep(s.state, "eachTurnEnd", 0);
    expect(observe(s.engine).hasKeyword(s.perm("base"), "Blocker")).toBe(true);
    advance(s.engine).ledgers.continuous.sweep(s.state, "eachTurnEnd", 1);
    expect(observe(s.engine).hasKeyword(s.perm("base"), "Blocker")).toBe(false);
  });

  it("gives no Blocker when the cost is declined or cannot be paid", async () => {
    const declined = await digivolveIntoWizardmon({ security: [vanillaLevel5], decline: true });
    expect(declined.state.players[0]!.security).toHaveLength(1);
    expect(observe(declined.engine).hasKeyword(declined.perm("base"), "Blocker")).toBe(false);

    const unpaid = await digivolveIntoWizardmon({ security: [] });
    expect(observe(unpaid.engine).hasKeyword(unpaid.perm("base"), "Blocker")).toBe(false);
  });

  it("gives Blocker when played", async () => {
    const s = setupEngine(
      { 0: { hand: [{ card: cardId, as: "played" }], security: [vanillaLevel5] } },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    s.state.memory = 5;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("played").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.security.length === 0);
    await drainMicrotasks(40);
    expect(observe(s.engine).hasKeyword(s.state.players[0]!.battleArea[0]!, "Blocker")).toBe(true);
  });

  it.each([
    { turnSeat: 0 as const, expectedDP: 4000 },
    { turnSeat: 1 as const, expectedDP: 6000 },
  ])("leaves the rival at $expectedDP DP when security is removed twice on seat $turnSeat's turn", async (example) => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: vanillaLevel5, as: "host", under: [cardId] }],
          security: [vanillaLevel3, vanillaLevel3, vanillaLevel3],
        },
        1: { battleArea: [{ card: vanillaLevel5, as: "rival" }] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    s.state.turnSeat = example.turnSeat;
    await s.ready();
    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await drainMicrotasks(40);
    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await drainMicrotasks(40);
    expect(s.perm("rival").currentDP).toBe(example.expectedDP);
  });
});
