import { randomUUID } from "node:crypto";
import { EffectDuration, type Permanent } from "@aegis/shared";
import { formatCustomKeywordToken } from "@aegis/shared/customCards/formatCustomKeywordToken";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";
import { CardColor } from "@aegis/shared/schema/enums";
import { describe, expect, it } from "vitest";
import { acquireCustomBuild } from "#api/engine/customCards/acquireCustomBuild";
import { getEffectModule } from "#api/engine/effects/registry";
import type { BoardSpec } from "#api/engine/scenario/types";
import { advance } from "#api/engine/testkit/advance";
import { settleAcrossTimers } from "#api/engine/testkit/harness";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import { observe } from "#api/engine/testkit/observe";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";
import "#api/cards/index";

const OFFICIAL_DIGIMON = "BT1-009";
const deck = Array.from({ length: 12 }, () => OFFICIAL_DIGIMON);
const mill = { kind: "TrashTopDeck", controller: "mine", amount: 1 };
const thisCard = { filter: { isSelfRef: true }, isSelf: true, count: 1 };
const ownDigimon = { controller: "mine", kind: ["Digimon"] };
const printed = { trigger: "Static", customKeywords: ["Berserk"], actions: [] };
const evoCosts = [{ color: CardColor.Red, level: 3, memoryCost: 0 }];

function gain(change: Record<string, unknown> = {}) {
  const target = { filter: ownDigimon, count: "all" };
  return { kind: "GainCustomKeyword", customKeyword: "Berserk", target, duration: "forTheTurn", ...change };
}

const holderAura = {
  trigger: "Static",
  actions: [
    gain({
      duration: "permanent",
      target: { filter: { ...ownDigimon, excludeSelf: true }, count: "all" },
    }),
  ],
};

type CustomMatch = ReturnType<typeof setupCustomScriptMatch>;

async function attackPlayer({ match, attacker }: { match: CustomMatch; attacker: Permanent }): Promise<void> {
  const countEndedAttacks = () => match.events.filter(({ kind }) => kind === "attackEnded").length;
  const endedBefore = countEndedAttacks();
  const { permanentId } = attacker;
  const intent = { type: "attack", attackerPermanentId: permanentId, target: { kind: "player" } } as const;
  expect(match.engine.applyIntent(0, intent)).toEqual({ ok: true });
  await settleAcrossTimers(() => countEndedAttacks() > endedBefore);
  expect(countEndedAttacks()).toBe(endedBefore + 1);
  await match.resolve();
}

type Source = "printed" | "gained" | "printed and gained";

function setupKeyword({ trigger, source }: { trigger: EffectTrigger; source: Source }) {
  const isPrinted = source !== "gained";
  return setupCustomScriptMatch({
    memory: 3,
    keywords: { Berserk: { reminder: "Trash your top card.", effects: [{ trigger, actions: [mill] }] } },
    cards: {
      holder: { name: "Holder", effects: isPrinted ? [printed] : [] },
      grower: { name: "Grower", level: 4, dp: 5000, evoCosts, effects: isPrinted ? [printed] : [] },
      aura: { name: "Aura", effects: source === "printed" ? [] : [holderAura] },
      weak: { name: "Weak", dp: 1000 },
    },
    board: (ids) => ({
      0: {
        battleArea: [
          { card: ids.holder, as: "holder" },
          { card: ids.aura, as: "aura" },
        ],
        hand: [
          { card: ids.holder, as: "played" },
          { card: ids.grower, as: "grower" },
        ],
        deck,
        security: [OFFICIAL_DIGIMON, OFFICIAL_DIGIMON],
      },
      1: {
        battleArea: [{ card: ids.weak, as: "weak", suspended: true }],
        deck,
        security: [ids.weak, ids.weak, ids.weak],
      },
    }),
  });
}

type Match = ReturnType<typeof setupKeyword>;

const situations: { trigger: EffectTrigger; act: (match: Match) => Promise<void> }[] = [
  { trigger: "OnPlay", act: (match) => match.play("played") },
  {
    trigger: "WhenDigivolving",
    act: async (match) => {
      const { permanentId } = match.perm("holder");
      const { instanceId } = match.inst("grower");
      expect(match.engine.applyIntent(0, { type: "digivolve", permanentId, instanceId })).toEqual({ ok: true });
    },
  },
  {
    trigger: "WhenAttacking",
    act: (match) => attackPlayer({ match, attacker: match.perm("holder") }),
  },
  {
    trigger: "EndOfAttack",
    act: (match) => attackPlayer({ match, attacker: match.perm("holder") }),
  },
  {
    trigger: "WhenBattleDeleteOpponent",
    act: async (match) => {
      const intent = {
        type: "attack",
        attackerPermanentId: match.perm("holder").permanentId,
        target: { kind: "permanent", permanentId: match.perm("weak").permanentId },
      } as const;
      expect(match.engine.applyIntent(0, intent)).toEqual({ ok: true });
      await advance(match.engine).finishAttack();
    },
  },
  {
    trigger: "Main",
    act: async (match) => {
      const holder = match.perm("holder");
      const [effect] = observe(match.engine).activatableEffects(holder);
      const intent = {
        type: "activateEffect",
        sourceInstanceId: holder.topCard.instanceId,
        effectKey: effect!.effectKey,
      } as const;
      expect(match.engine.applyIntent(0, intent)).toEqual({ ok: true });
    },
  },
  ...(["StartOfYourTurn", "StartOfYourMainPhase", "EndOfYourTurn", "EndOfAllTurns"] satisfies EffectTrigger[]).map(
    (trigger) => ({ trigger, act: (match: Match) => advance(match.engine).runTurn(0) }),
  ),
  ...(["StartOfOpponentsTurn", "StartOfOpponentsMainPhase", "EndOfOpponentsTurn"] satisfies EffectTrigger[]).map(
    (trigger) => ({
      trigger,
      act: async (match: Match) => {
        match.state.turnSeat = 1;
        await advance(match.engine).runTurn(1);
      },
    }),
  ),
];

describe("custom keyword triggers", () => {
  const cases = situations.flatMap(({ trigger, act }) =>
    (["printed", "gained", "printed and gained"] as const).map((source) => ({ trigger, source, act })),
  );

  it.each(cases)("activates [$trigger] once when it is $source", async ({ trigger, source, act }) => {
    const match = setupKeyword({ trigger, source });
    await match.ready();
    const before = match.state.players[0]!.trash.length;
    await act(match);
    await match.resolve();
    expect(match.state.players[0]!.trash.length - before).toBe(1);
  });
});

const drawKeyword = {
  Berserk: { effects: [{ trigger: "WhenAttacking", frequency: "OncePerTurn", actions: [mill] }] },
};
const boost = (keywords: Record<string, unknown>) => ({
  trigger: "Static",
  actions: [
    {
      kind: "ModifyDP",
      target: { filter: { ...ownDigimon, ...keywords }, count: "all" },
      amount: 1000,
      duration: "permanent",
    },
  ],
});

function setupGain({
  actions,
  board,
}: {
  actions: unknown[];
  board?: (ids: Record<"giver" | "grower", string>) => BoardSpec;
}) {
  return setupCustomScriptMatch({
    memory: 10,
    keywords: drawKeyword,
    cards: {
      giver: { name: "Giver", effects: [{ trigger: "OnPlay", actions }] },
      grower: { name: "Grower", level: 4, dp: 20_000, evoCosts },
    },
    board:
      board ??
      ((ids) => ({
        0: {
          battleArea: [{ card: OFFICIAL_DIGIMON, as: "official", dp: 20_000 }],
          hand: [
            { card: ids.giver, as: "giver" },
            { card: ids.grower, as: "grower" },
          ],
          deck,
        },
        1: { deck, security: deck.slice(0, 5) },
      })),
  });
}

describe("custom keywords on the field", () => {
  it("gives an official Digimon the keyword only for the stated time", async () => {
    const match = setupGain({ actions: [gain()] });
    await match.play("giver");
    const official = match.perm("official");
    expect(official.grantedKeywords).toHaveLength(1);
    await attackPlayer({ match, attacker: official });
    expect(match.state.players[0]!.trash).toHaveLength(1);
    await advance(match.engine).runTurn(0);
    expect(official.grantedKeywords).toHaveLength(0);
  });

  it("limits a gained and repeated keyword to its uses per turn", async () => {
    const match = setupGain({ actions: [gain(), gain()] });
    await match.play("giver");
    const official = match.perm("official");
    await attackPlayer({ match, attacker: official });
    await advance(match.engine).verb.unsuspend([official.permanentId]);
    await attackPlayer({ match, attacker: official });
    expect(match.state.players[0]!.trash).toHaveLength(1);
  });

  it("keeps a gained keyword after the Digimon digivolves", async () => {
    const match = setupGain({ actions: [gain()] });
    await match.play("giver");
    const official = match.perm("official");
    await advance(match.engine).verb.digivolveFromInstance(official.permanentId, match.inst("grower").instanceId);
    await attackPlayer({ match, attacker: official });
    expect(match.state.players[0]!.trash).toHaveLength(1);
  });

  it("reaches Digimon that enter later when the effect says so", async () => {
    const match = setupGain({ actions: [gain({ includeLaterEntrants: true })] });
    await match.play("giver");
    await match.play("grower");
    expect(match.perm("grower").grantedKeywords).toHaveLength(1);
  });

  it("does not reach Digimon that enter later by default", async () => {
    const match = setupGain({ actions: [gain()] });
    await match.play("giver");
    await match.play("grower");
    expect(match.perm("grower").grantedKeywords).toHaveLength(0);
  });

  it.each(["byEffect", "dpReachedZero"] as const)("activates [On Deletion] when deleted %s", async (cause) => {
    const match = setupCustomScriptMatch({
      keywords: { Berserk: { effects: [{ trigger: "OnDeletion", actions: [mill] }] } },
      cards: { holder: { effects: [printed] }, bystander: { effects: [printed] } },
      board: (ids) => ({
        0: {
          battleArea: [{ card: ids.holder, as: "holder" }, ids.bystander],
          hand: [{ card: "BT1-085", as: "filler" }],
          deck,
        },
        1: {},
      }),
    });
    await match.ready();
    const { permanentId } = match.perm("holder");
    if (cause === "byEffect") {
      await advance(match.engine).verb.deletePermanent([permanentId], cause);
    } else {
      await advance(match.engine).verb.modifyDP(permanentId, -9000, EffectDuration.UntilEachTurnEnd);
      await match.play("filler");
    }
    await match.resolve();
    const { battleArea, trash } = match.state.players[0]!;
    expect(battleArea.map((permanent) => permanent.permanentId)).not.toContain(permanentId);
    expect(trash).toHaveLength(2);
  });

  it("gives an inherited keyword to the Digimon above it", async () => {
    const match = setupCustomScriptMatch({
      keywords: drawKeyword,
      cards: { source: { effects: [{ ...printed, isInherited: true }] } },
      board: (ids) => ({
        0: {
          battleArea: [
            { card: OFFICIAL_DIGIMON, as: "host", dp: 20_000, under: [ids.source] },
            { card: ids.source, as: "loose" },
          ],
          deck,
        },
        1: { deck, security: deck.slice(0, 5) },
      }),
    });
    await match.ready();
    expect(match.perm("host").keywords).toHaveLength(1);
    expect(match.perm("loose").keywords).toHaveLength(0);
    await attackPlayer({ match, attacker: match.perm("host") });
    expect(match.state.players[0]!.trash).toHaveLength(1);
  });

  it("applies the continuous part of a keyword before effects that read keywords", async () => {
    const guard = {
      trigger: "Static",
      actions: [
        { kind: "GainKeyword", target: thisCard, keyword: { keyword: "Blocker" }, duration: "permanent" },
        { kind: "ModifyDP", target: thisCard, amount: 2000, duration: "permanent" },
      ],
    };
    const match = setupCustomScriptMatch({
      keywords: { Berserk: { effects: [guard] } },
      cards: {
        reader: { effects: [boost({ keywords: ["Blocker"] }), boost({ customKeywords: ["Berserk"] })] },
        opposite: { effects: [boost({ excludeCustomKeywords: ["Berserk"] })] },
        holder: { dp: 3000, effects: [printed] },
      },
      board: (ids) => ({
        0: {
          battleArea: [
            { card: ids.reader, as: "reader" },
            { card: ids.opposite, as: "opposite" },
            { card: ids.holder, as: "holder" },
          ],
        },
        1: {},
      }),
    });
    await match.ready();
    expect(match.perm("holder").currentDP).toBe(7000);
    expect(match.perm("reader").currentDP).toBe(4000);
    expect(match.perm("holder").keywords).toContain("Blocker");
  });

  it.each(["printed", "gained", "printed and gained"] as const)(
    "limits a %s [All Turns] watcher to once per turn",
    async (source) => {
      const watcher = {
        kind: "SubTrigger",
        event: "whenSuspended",
        sourceFilter: { isSelfRef: true },
        actions: [mill],
      };
      const match = setupCustomScriptMatch({
        keywords: { Berserk: { effects: [{ trigger: "AllTurns", frequency: "OncePerTurn", actions: [watcher] }] } },
        cards: {
          holder: { effects: source === "gained" ? [] : [printed] },
          aura: { effects: source === "printed" ? [] : [holderAura] },
        },
        board: (ids) => ({ 0: { battleArea: [{ card: ids.holder, as: "holder" }, ids.aura], deck }, 1: {} }),
      });
      await match.ready();
      const permanentIds = [match.perm("holder").permanentId];
      for (let repeat = 0; repeat < 2; repeat += 1) {
        await advance(match.engine).verb.suspend(permanentIds);
        await match.resolve();
        await advance(match.engine).verb.unsuspend(permanentIds);
      }
      expect(match.state.players[0]!.trash).toHaveLength(1);
    },
  );

  it("checks both wanted and unwanted keywords in one filter", async () => {
    const match = setupCustomScriptMatch({
      keywords: { Berserk: { effects: [] }, Haste: { effects: [] } },
      cards: {
        reader: { effects: [boost({ customKeywords: ["Berserk"], excludeCustomKeywords: ["Haste"] })] },
        berserk: { effects: [printed] },
        both: { effects: [{ ...printed, customKeywords: ["Berserk", "Haste"] }] },
      },
      board: (ids) => ({
        0: { battleArea: [ids.reader, { card: ids.berserk, as: "berserk" }, { card: ids.both, as: "both" }] },
        1: {},
      }),
    });
    await match.ready();
    expect([match.perm("berserk").currentDP, match.perm("both").currentDP]).toEqual([4000, 3000]);
  });

  it.each([
    ["with", "customKeywords", "holder"],
    ["without", "excludeCustomKeywords", "plain"],
  ] as const)("finds cards in hand %s a printed keyword", async (_description, filterKey, expected) => {
    const target = { filter: { controller: "mine", zone: "hand", [filterKey]: ["Berserk"] }, count: "all" };
    const match = setupCustomScriptMatch({
      keywords: drawKeyword,
      cards: {
        searcher: { effects: [{ trigger: "OnPlay", actions: [{ kind: "Trash", target }] }] },
        holder: { effects: [printed] },
        plain: { name: "Plain" },
      },
      board: (ids) => ({ 0: { hand: [{ card: ids.searcher, as: "searcher" }, ids.holder, ids.plain], deck }, 1: {} }),
    });
    await match.play("searcher");
    expect(match.state.players[0]!.trash.map(({ cardId }) => cardId)).toEqual([match.cardIds[expected]]);
  });

  it("checks whether this card has the keyword", async () => {
    const condition = { kind: "selfHasCustomKeyword", customKeyword: "Berserk" };
    const effects = [{ trigger: "OnPlay", condition, actions: [mill] }];
    const match = setupCustomScriptMatch({
      memory: 10,
      keywords: drawKeyword,
      cards: { holder: { effects: [printed, ...effects] }, plain: { effects } },
      board: (ids) => ({
        0: {
          hand: [
            { card: ids.holder, as: "holder" },
            { card: ids.plain, as: "plain" },
          ],
          deck,
        },
        1: {},
      }),
    });
    await match.play("plain");
    expect(match.state.players[0]!.trash).toHaveLength(0);
    await match.play("holder");
    expect(match.state.players[0]!.trash).toHaveLength(1);
  });
});

describe("loading custom keywords", () => {
  const keyword = { keywordId: randomUUID(), name: "Berserk", reminder: "", effects: [] };
  const cards = [{ effects: [printed] }];

  it("removes the keyword with the last match that uses it", () => {
    const payload = buildCustomPayload({ cards, keywords: [keyword] });
    const token = formatCustomKeywordToken({ customBuild: payload, keywordId: keyword.keywordId });
    const { release } = loadCustomPayload(payload);
    expect(getEffectModule(token)).toBeDefined();
    release();
    expect(getEffectModule(token)).toBeUndefined();
  });

  it.each([
    ["a card uses a keyword the build does not have", undefined, "invalid_script"],
    ["a name is an official keyword", [{ ...keyword, name: "Rush" }], "invalid_keyword"],
    ["a name repeats", [keyword, { ...keyword, keywordId: randomUUID() }], "invalid_keyword"],
    ["the ID is malformed", [{ ...keyword, keywordId: "1" }], "invalid_keyword"],
    [
      "an effect works outside the battle area",
      [{ ...keyword, effects: [{ trigger: "Security", actions: [mill] }] as unknown as CardEffect[] }],
      "invalid_keyword",
    ],
  ])("refuses a build when %s", (_description, keywords, reason) => {
    expect(acquireCustomBuild(buildCustomPayload({ cards, keywords }))).toMatchObject({ isLoaded: false, reason });
  });
});
