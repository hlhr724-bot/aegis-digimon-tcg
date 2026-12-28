import { getCardDefinition } from "@aegis/shared/cards/registry";
import { EffectTiming } from "@aegis/shared/schema/enums";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "BD07-06";
const skullKnightmon = "BT7-058";
const deadlyAxemon = "BT7-059";
const cavalierMode = "BT8-062";
const knightmon = "ST13-12";
const vanillaBlackLevel5 = "BT2-060";
const nearName = "ST13-10";

type PlayParams = { hand?: string[]; trash?: string[]; decline?: boolean };

async function play({ hand = [], trash = [], decline = false }: PlayParams) {
  const s = setupEngine(
    { 0: { hand: [{ card: cardId, as: "axe" }, ...hand], trash } },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 4;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("axe").instanceId })).toEqual({ ok: true });
  await settle(() => s.state.players[0]!.battleArea.length === 1 && s.state.pendingDecision === undefined);
  await drainMicrotasks(60);
  return s.state.players[0]!;
}

describe("BD07-06 SkullKnightmon: Mighty Axe Mode", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "SkullKnightmon: Mighty Axe Mode",
      colors: ["Black"],
      level: 4,
      playCost: 4,
      dp: 3000,
      evoCosts: [{ color: "Black", level: 3, memoryCost: 2 }],
      types: ["Enhancement"],
      rarity: "U",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it.each([
    ["hand", skullKnightmon],
    ["trash", deadlyAxemon],
    ["trash", cavalierMode],
  ])("places a matching card from the %s: %s", async (zone, card) => {
    const player = await play({ [zone]: [card] });

    expect(player.battleArea[0]!.stack.map((source) => source.cardId)).toEqual([card]);
    expect(player.hand).toHaveLength(0);
    expect(player.trash).toHaveLength(0);
  });

  it("places no other card and lets you decline", async () => {
    expect((await play({ hand: [knightmon], trash: [nearName] })).battleArea[0]!.stack).toHaveLength(0);
    expect((await play({ hand: [skullKnightmon], decline: true })).battleArea[0]!.stack).toHaveLength(0);
  });

  it("unsuspends only when it places a card", async () => {
    for (const [hand, suspended] of [
      [[skullKnightmon], false],
      [[], true],
    ] as const) {
      const s = setupEngine(
        { 0: { battleArea: [{ card: cardId, as: "axe", suspended: true }], hand: [...hand] } },
        { autoSelectCards: true, autoAcceptOptional: true },
      );
      await s.ready();
      await advance(s.engine).fireForPermanent(EffectTiming.OnPlay, s.perm("axe"));
      await drainMicrotasks(60);
      expect(s.perm("axe").isSuspended).toBe(suspended);
    }
  });

  it("has Blocker and gives it to a [Knightmon] host only during the opponent's turn", async () => {
    const s = setupEngine({
      0: {
        battleArea: [
          { card: cardId, as: "axe" },
          { card: knightmon, as: "knightmon", under: [cardId] },
          { card: vanillaBlackLevel5, as: "other", under: [cardId] },
        ],
      },
    });
    s.state.turnSeat = 1;
    await s.ready();
    const hasBlocker = (alias: string) => observe(s.engine).hasKeyword(s.perm(alias), "Blocker");
    expect(["axe", "knightmon", "other"].map(hasBlocker)).toEqual([true, true, false]);

    s.state.turnSeat = 0;
    await s.engine.recomputeContinuousEffects();
    expect(["axe", "knightmon", "other"].map(hasBlocker)).toEqual([true, false, false]);
  });

  it("is also treated as [SkullKnightmon] and [DeadlyAxemon]", async () => {
    const player = await play({ trash: [cardId] });

    expect(player.battleArea[0]!.stack.map((source) => source.cardId)).toEqual([cardId]);
  });
});
