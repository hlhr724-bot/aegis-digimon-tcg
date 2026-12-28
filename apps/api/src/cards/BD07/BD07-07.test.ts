import { EffectTiming } from "@aegis/shared";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { describe, expect, it } from "vitest";
import { runtimeCompiledCard } from "#api/engine/effects/interpreter";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, settle, setupEngine } from "#api/engine/testkit/harness";
import "#api/cards/index";

const cardId = "BD07-07";
const dorugamon = "BT7-062";
const xAntibodySource = "BT13-063";
const plainBlackLevel4 = "BT3-067";
const plainBlackLevel3 = "ST5-02";
const kotaDomoto = "BT7-090";
const otherTamer = "BT1-085";
const xAntibodyHost = "BT7-065";
const plainBlackLevel6 = "BT2-064";
const redLevel3 = "BT1-009";
const redLevel4 = "BT1-014";

type EvolveParams = { base: string; under: string[]; tamer?: string; targetUnder?: string[] };

async function targetTopAfterDigivolving({ base, under, tamer, targetUnder = [redLevel3] }: EvolveParams) {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: base, as: "host", under }, ...(tamer === undefined ? [] : [{ card: tamer, as: "tamer" }])],
        hand: [{ card: cardId, as: "evolving" }],
        deck: [redLevel3],
      },
      1: { battleArea: [{ card: redLevel4, as: "target", under: targetUnder }] },
    },
    { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 3;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("host").permanentId,
      instanceId: s.inst("evolving").instanceId,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("host").topCard?.cardId === cardId && s.state.pendingDecision === undefined);
  await drainMicrotasks(60);
  return s.perm("target").topCard!.cardId;
}

async function endTurn(host: string, hand: string[], decline = false) {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: host, as: "host", under: [cardId] }], hand, deck: [redLevel3, redLevel3] },
      1: { security: [redLevel3, redLevel3, redLevel3], deck: [redLevel3, redLevel3] },
    },
    decline
      ? { autoSelectCards: true, autoDeclineOptional: true }
      : { autoSelectCards: true, autoAcceptOptional: true },
  );
  s.state.memory = 5;
  await s.ready();
  await advance(s.engine).runTurn(0);
  return { security: s.state.players[1]!.security.length, stack: s.perm("host").stack.map((card) => card.cardId) };
}

describe("BD07-07 DoruGreymon", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "DoruGreymon",
      colors: ["Black"],
      level: 5,
      playCost: 7,
      dp: 6000,
      evoCosts: [{ color: "Black", level: 4, memoryCost: 3 }],
      types: ["Beast Dragon", "X Antibody"],
      rarity: "C",
    });
    expect(runtimeCompiledCard(cardId)).toMatchObject({ coverage: "full", residual: [] });
  });

  it("de-digivolves with [Kota Domoto] or with 2 [X Antibody] digivolution cards", async () => {
    expect(await targetTopAfterDigivolving({ base: plainBlackLevel4, under: [], tamer: kotaDomoto })).toBe(redLevel3);
    expect(await targetTopAfterDigivolving({ base: dorugamon, under: [xAntibodySource] })).toBe(redLevel3);
  });

  it("does nothing with 1 [X Antibody] digivolution card and another Tamer", async () => {
    expect(await targetTopAfterDigivolving({ base: dorugamon, under: [plainBlackLevel3], tamer: otherTamer })).toBe(
      redLevel4,
    );
  });

  it("attacks at the end of your turn after placing an [X Antibody] Digimon at the bottom", async () => {
    const result = await endTurn(xAntibodyHost, [xAntibodySource, plainBlackLevel3]);

    expect(result).toEqual({ security: 2, stack: [xAntibodySource, cardId] });
  });

  it("does not attack without the trait, without a card to place, or when you decline", async () => {
    expect(await endTurn(plainBlackLevel6, [xAntibodySource])).toEqual({ security: 3, stack: [cardId] });
    expect(await endTurn(xAntibodyHost, [plainBlackLevel3])).toEqual({ security: 3, stack: [cardId] });
    expect(await endTurn(xAntibodyHost, [xAntibodySource], true)).toEqual({ security: 3, stack: [cardId] });
  });

  it("attacks only once per turn, even after the host unsuspends", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: xAntibodyHost, as: "host", under: [cardId] }], hand: [xAntibodySource] },
        1: { security: [redLevel3, redLevel3, redLevel3] },
      },
      { autoSelectCards: true, autoAcceptOptional: true },
    );
    await s.ready();
    await advance(s.engine).fire(EffectTiming.EndOfYourTurn, s.perm("host"));
    await settle(() => s.state.players[1]!.security.length === 2 && s.state.pendingDecision === undefined);
    await advance(s.engine).verb.unsuspend([s.perm("host").permanentId]);
    expect(s.perm("host").isSuspended).toBe(false);
    s.give(0, "hand", dorugamon);

    await advance(s.engine).fire(EffectTiming.EndOfYourTurn, s.perm("host"));
    await drainMicrotasks(60);

    expect(s.perm("host").isSuspended).toBe(false);
    expect(s.state.players[1]!.security).toHaveLength(2);
    expect(s.perm("host").stack).toHaveLength(2);
    expect(s.state.players[0]!.hand).toHaveLength(1);
  });
});
