import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CardColor, CardKind, Phase } from "@aegis/shared/schema/enums";
import { beforeAll, describe, expect, it } from "vitest";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { advance } from "#api/engine/testkit/advance";
import { observe } from "#api/engine/testkit/observe";
import { setupCustomScriptMatch } from "#api/engine/testkit/setupCustomScriptMatch";
import "#api/cards/index";

let index: SuggestionIndex;
beforeAll(async () => {
  index = await getSuggestionIndex();
}, 120_000);

async function readCard(request: SuggestCustomScriptRequest) {
  const result = await suggestScript({ index, request });
  expect(result.isComplete).toBe(true);
  return { ...request, ...(JSON.parse(result.script ?? "{}") as ScriptPiece) };
}

const fleet = { types: ["Fleet"] };
const tamer = { kind: CardKind.Tamer, dp: undefined, level: undefined };
const option = { kind: CardKind.Option, dp: undefined, level: undefined, colors: [CardColor.Red], playCost: 7 };
const beacon = { ...option, name: "Harbor Signal" };
const requirement = "[DNA Digivolve] [North Tide] + [South Tide]: Cost 0";
const north = { name: "North Tide" };
const south = { name: "South Tide" };

describe("custom actions and their costs", () => {
  it("draws only for the card that moves from breeding, without an official sample", async () => {
    const source = await readCard({ effectText: "[When Moving] draw 1" });
    const match = setupCustomScriptMatch({
      cards: { source, north, south },
      board: (ids) => ({
        0: { breeding: { card: ids.source, as: "moving" }, battleArea: [ids.source], deck: [ids.north, ids.south] },
        1: {},
      }),
    });
    await match.ready();
    match.state.phase = Phase.Breeding;
    expect(match.state.players[0]!.hand).toHaveLength(0);
    expect(
      match.engine.applyIntent(0, { type: "moveFromBreeding", permanentId: match.perm("moving").permanentId }),
    ).toEqual({ ok: true });
    await match.resolve();
    expect(match.state.players[0]!.hand).toHaveLength(1);
    expect(match.state.players[0]!.deck).toHaveLength(1);
    expect(match.state.players[1]!.hand).toHaveLength(0);
  });
  it.each([true, false])(
    "pays with one of each exact name before playing a card from hand, both available %s",
    async (both) => {
      const source = await readCard({
        effectText:
          "[On Deletion] By returning 1 [North Tide] and 1 [South Tide] from your trash to the bottom of the deck, you may play 1 [High Tide] from your hand or trash without paying the cost.",
      });
      const match = setupCustomScriptMatch({
        cards: { source, north, south, imitation: { name: "South Tide X" }, result: { name: "High Tide" } },
        board: (ids) => ({
          0: {
            battleArea: [{ card: ids.source, as: "base" }],
            trash: [ids.north, ids.north, ids.imitation, ...(both ? [ids.south] : [])],
            hand: [ids.result],
          },
          1: {},
        }),
      });
      await match.ready();
      await advance(match.engine).verb.deletePermanent([match.perm("base").permanentId], "byEffect");
      await match.resolve();
      const player = match.state.players[0]!;
      expect(player.battleArea.map((p) => p.topCard.cardId)).toEqual(both ? [match.cardIds.result] : []);
      expect(player.deck.map((c) => c.cardId).sort()).toEqual(
        both ? [match.cardIds.north, match.cardIds.south].sort() : [],
      );
      expect(match.state.memory).toBe(5);
    },
  );

  it("counts only the different levels actually returned after DNA digivolution", async () => {
    const result = await readCard({
      effectText:
        requirement +
        "\n[When Digivolving] Delete 1 of your opponent's Digimon. Then, if DNA digivolving, by returning 1 of each card with different levels from your opponent's trash to the top of the deck, gain 2 memory for each card returned.",
    });
    const match = setupCustomScriptMatch({
      memory: 0,
      cards: { north, south, result: { ...result, level: 5 }, four: { level: 4 }, tamer },
      board: (ids) => ({
        0: {
          battleArea: [
            { card: ids.north, as: "first" },
            { card: ids.south, as: "second" },
          ],
          hand: [{ card: ids.result, as: "dna" }],
          deck: [ids.north],
        },
        1: { battleArea: [ids.four], trash: [ids.north, ids.south, ids.tamer] },
      }),
    });
    await match.ready();
    expect(
      match.engine.applyIntent(0, {
        type: "dnaDigivolve",
        materialPermanentIds: [match.perm("first").permanentId, match.perm("second").permanentId],
        instanceId: match.inst("dna").instanceId,
      }),
    ).toEqual({ ok: true });
    await match.resolve();
    expect(match.state.players[1]!.battleArea).toHaveLength(0);
    expect(match.state.players[1]!.deck).toHaveLength(2);
    expect(match.state.players[1]!.trash.map((c) => c.cardId)).toContain(match.cardIds.tamer);
    expect(match.state.memory).toBe(4);
  });

  it("returns opposing Digimon before DNA digivolving into the resolving Option", async () => {
    const result = await readCard({
      effectText: requirement,
      optionEffectText:
        "[Main] Place 2 of your opponent's Digimon at the top of the deck. Then, 2 of your Digimon may DNA digivolve into this card.",
    });
    const match = setupCustomScriptMatch({
      cards: {
        north,
        south,
        result: { ...result, level: 5, optionName: "Join Forces", optionColors: [CardColor.Red] },
        tamer,
      },
      board: (ids) => ({
        0: { battleArea: [ids.north, ids.south], hand: [{ card: ids.result, as: "dual" }], deck: [ids.north] },
        1: { battleArea: [ids.north, ids.south, ids.tamer] },
      }),
    });
    await match.ready();
    expect(
      match.engine.applyIntent(0, { type: "playCard", useAs: "option", instanceId: match.inst("dual").instanceId }),
    ).toEqual({ ok: true });
    await match.resolve();
    expect(match.state.players[1]!.deck).toHaveLength(2);
    expect(match.state.players[1]!.battleArea.map((p) => p.topCard.cardId)).toEqual([match.cardIds.tamer]);
    expect(match.state.players[0]!.battleArea.map((p) => p.topCard.cardId)).toEqual([match.cardIds.result]);
  });

  it.each([0, 1, 2, 5])("repeats deletion once per pair of %i named placed Options", async (count) => {
    const source = await readCard({
      effectText:
        "[On Play][When Digivolving] Activate the effect below. Then, for every 2 placed [Harbor Signal] in your battle area, activate it again.\n-Delete 1 of your opponent's Digimon.",
    });
    const match = setupCustomScriptMatch({
      cards: { source, beacon, imitation: { ...option, name: "Harbor Signal X" }, north },
      board: (ids) => ({
        0: {
          hand: [{ card: ids.source, as: "play" }],
          battleArea: [ids.imitation, ...Array<string>(count).fill(ids.beacon)],
        },
        1: { battleArea: [ids.beacon, ...Array<string>(4).fill(ids.north)] },
      }),
    });
    await match.play("play");
    expect(match.state.players[1]!.trash).toHaveLength(1 + Math.floor(count / 2));
  });

  it.each([1, 2])("rechecks the trash count after milling with %i Options already there", async (count) => {
    const source = await readCard({
      effectText:
        "[On Play][When Digivolving] Trash the top 2 cards of your deck. Then, if you have 3 or more Option cards in the trash, you may return 1 card with the [Fleet] or [Watch] trait or an use cost of 7 from your trash to the hand to the hand.",
    });
    const match = setupCustomScriptMatch({
      cards: { source, beacon, seven: { playCost: 7 }, cheap: { ...option, playCost: 1 } },
      board: (ids) => ({
        0: {
          hand: [{ card: ids.source, as: "play" }],
          trash: [ids.seven, ...Array<string>(count).fill(ids.cheap)],
          deck: [ids.beacon, ids.seven],
        },
        1: {},
      }),
    });
    await match.play("play");
    expect(match.state.players[0]!.hand.map((c) => c.cardId)).toEqual(count === 2 ? [match.cardIds.beacon] : []);
  });
});

describe("custom continuous effects", () => {
  it("grants both keywords to allied trait Digimon only, for as long as the source remains", async () => {
    const source = await readCard({
      effectText: "[All Turns] All of your [Fleet] trait Digimon gain <Blocker> and <Guard>.",
    });
    const match = setupCustomScriptMatch({
      cards: { source, fleet, north },
      board: (ids) => ({
        0: {
          battleArea: [
            { card: ids.source, as: "source" },
            { card: ids.fleet, as: "ally" },
            { card: ids.north, as: "other" },
          ],
        },
        1: { battleArea: [{ card: ids.fleet, as: "enemy" }] },
      }),
    });
    await match.ready();
    for (const keyword of ["Guard", "Blocker"] as const) {
      expect(observe(match.engine).hasKeyword(match.perm("ally"), keyword)).toBe(true);
      expect(observe(match.engine).hasKeyword(match.perm("other"), keyword)).toBe(false);
      expect(observe(match.engine).hasKeyword(match.perm("enemy"), keyword)).toBe(false);
    }
    await advance(match.engine).verb.deletePermanent([match.perm("source").permanentId], "byEffect");
    await match.resolve();
    expect(observe(match.engine).hasKeyword(match.perm("ally"), "Blocker")).toBe(false);
  });

  it.each([0, 1] as const)("prevents a removal by seat %i only at the cost of an allied Tamer", async (seat) => {
    const source = await readCard({
      effectText:
        "[All Turns][Once per Turn] When any of your [Fleet] trait Digimon or Tamers would leave the battle area other than by your effects, by deleting 1 of your [Fleet] trait Tamers, they don't leave.",
    });
    const match = setupCustomScriptMatch({
      cards: { source, fleet, payment: { ...tamer, ...fleet } },
      board: (ids) => ({
        0: { battleArea: [ids.source, { card: ids.fleet, as: "ally" }, ids.payment] },
        1: {},
      }),
    });
    await match.ready();
    const { verb } = advance(match.engine);
    verb.enterEffectResolution(seat, ["Digimon"]);
    await verb.deletePermanent([match.perm("ally").permanentId], "byEffect");
    verb.leaveEffectResolution();
    await match.resolve();
    expect(match.state.players[0]!.trash.map((c) => c.cardId)).toEqual([
      seat === 1 ? match.cardIds.payment : match.cardIds.fleet,
    ]);
  });

  it("offers only the named trait at a fixed cost despite missing evolution requirements", async () => {
    const source = await readCard({
      effectText:
        "[All Turns] This Digimon can digivolve into a [Fleet] trait Digimon card for a digivolution cost of 5, ignoring digivolution requirements.",
    });
    const match = setupCustomScriptMatch({
      cards: { source, goal: { ...fleet, level: 6 }, wrong: { level: 6 } },
      board: (ids) => ({
        0: {
          battleArea: [{ card: ids.source, as: "base" }],
          hand: [
            { card: ids.goal, as: "result" },
            { card: ids.wrong, as: "wrong" },
          ],
          deck: [ids.source],
        },
        1: {},
      }),
    });
    await match.ready();
    const permanentId = match.perm("base").permanentId;
    expect(
      match.engine.applyIntent(0, { type: "digivolve", permanentId, instanceId: match.inst("wrong").instanceId }),
    ).toMatchObject({ ok: false });
    expect(
      match.engine.applyIntent(0, { type: "digivolve", permanentId, instanceId: match.inst("result").instanceId }),
    ).toEqual({ ok: true });
    await match.resolve();
    expect(match.perm("base").topCard.cardId).toBe(match.cardIds.goal);
    expect(match.state.memory).toBe(0);
  });
});

describe("custom effects during attacks", () => {
  it.each([true, false])(
    "an inherited action pays for a discounted evolution from trash only with an eligible Tamer %s",
    async (eligible) => {
      const source = await readCard({
        inheritedEffectText:
          "[When Attacking][Once per Turn] By deleting 1 of your [Fleet] trait Tamers, this Digimon may digivolve into a [Fleet] trait Digimon card in your trash with the cost reduced by 3.",
      });
      const match = setupCustomScriptMatch({
        cards: {
          source,
          payment: { ...tamer, ...(eligible && fleet) },
          base: { level: 4, dp: 8000 },
          goal: { ...fleet, level: 5, dp: 9000, evoCosts: [{ level: 4, color: CardColor.Red, memoryCost: 5 }] },
        },
        board: (ids) => ({
          0: {
            battleArea: [{ card: ids.base, as: "attacker", under: [ids.source] }, ids.payment],
            trash: [ids.goal],
            deck: [ids.base],
          },
          1: { security: [ids.source] },
        }),
      });
      await match.ready();
      expect(
        match.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: match.perm("attacker").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await match.resolve();
      expect(match.perm("attacker").topCard.cardId).toBe(eligible ? match.cardIds.goal : match.cardIds.base);
      expect(match.state.memory).toBe(eligible ? 3 : 5);
      expect(match.state.players[0]!.trash.map((c) => c.cardId)).toEqual([
        eligible ? match.cardIds.payment : match.cardIds.goal,
      ]);
    },
  );

  it.each([true, false])(
    "uses a cost-matched Option from trash only after Delay is armed, just placed %s",
    async (enteredThisTurn) => {
      const source = await readCard({
        effectText:
          "[Your Turn] When one of your [Fleet] trait Digimon attacks, <Delay>.\n-You may use 1 Option card with an use cost of 7 from your trash ignoring color requirements and without paying the cost.",
      });
      const match = setupCustomScriptMatch({
        cards: {
          source: { ...option, ...source, playCost: 2 },
          attacker: { ...fleet, dp: 8000 },
          wrong: {
            ...option,
            playCost: 6,
            effects: [{ trigger: "Main", actions: [{ kind: "GainMemory", amount: 4 }] }],
          },
          result: {
            ...option,
            colors: [CardColor.Blue],
            effects: [{ trigger: "Main", actions: [{ kind: "GainMemory", amount: 1 }] }],
          },
        },
        board: (ids) => ({
          0: {
            battleArea: [
              { card: ids.attacker, as: "attacker" },
              { card: ids.source, enteredThisTurn },
            ],
            trash: [ids.wrong, ids.result],
          },
          1: { security: [ids.attacker] },
        }),
      });
      await match.ready();
      expect(
        match.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: match.perm("attacker").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await match.resolve();
      expect(match.state.players[0]!.trash.some((c) => c.cardId === match.cardIds.source)).toBe(!enteredThisTurn);
      expect(match.state.memory).toBe(enteredThisTurn ? 5 : 6);
    },
  );

  it.each([true, false])(
    "only the promoted Digimon attacks without suspending after its own stack is trashed %s",
    async (ownsTrigger) => {
      const watcher = await readCard({
        effectText:
          "[Your Turn][Once per Turn] When this Digimon's top stacked cards are trashed, it may attack without suspending.",
      });
      const match = setupCustomScriptMatch({
        cards: { watcher: { ...watcher, dp: 12000 }, cover: { level: 5 }, north },
        board: (ids) => ({
          0: {
            battleArea: [
              { card: ids.cover, as: "base", under: [ownsTrigger ? ids.watcher : ids.north] },
              ...(ownsTrigger ? [] : [ids.watcher]),
            ],
          },
          1: { security: [ids.north, ids.north] },
        }),
      });
      await match.ready();
      await advance(match.engine).verb.deDigivolve(match.perm("base").permanentId, 1);
      await match.resolve();
      expect(match.perm("base").isSuspended).toBe(false);
      expect(match.state.players[1]!.security).toHaveLength(ownsTrigger ? 1 : 2);
    },
  );
});

describe("custom security searches", () => {
  it.each(["beacon", "ally", "none", "decline", "both"] as const)(
    "recovers only if the optional security choice moves a card: %s",
    async (choice) => {
      const source = await readCard({
        effectText:
          "[On Play][When Digivolving] Search your security stack. Among it, you may place 1 [Harbor Signal] in the battle area or play 1 [Fleet] trait Tamer card without paying the cost. Then, shuffle your security stack. If this effect placed or played cards, <Recovery +1>.",
      });
      const selected = choice === "both" ? "ally" : choice;
      const target = { none: "north", decline: "beacon", beacon: "beacon", ally: "ally" } as const;
      const match = setupCustomScriptMatch({
        autoDeclineOptional: choice === "decline",
        preferOptionIndex: choice === "both" ? 1 : undefined,
        cards: { source, beacon, ally: { ...tamer, ...fleet }, north, decoy: { ...option, name: "Harbor Signal X" } },
        board: (ids) => ({
          0: {
            hand: [{ card: ids.source, as: "play" }],
            security: [ids.decoy, ...(choice === "both" ? [ids.beacon] : []), ids[target[selected]]],
            deck: [ids.north],
          },
          1: {},
        }),
      });
      await match.play("play");
      const player = match.state.players[0]!;
      const moved = selected === "beacon" || selected === "ally";
      expect(match.state.pendingDecision).toBeUndefined();
      expect(player.battleArea.map((card) => card.topCard.cardId)).toEqual([
        match.cardIds.source,
        ...(moved ? [match.cardIds[selected]] : []),
      ]);
      expect(player.deck).toHaveLength(moved ? 0 : 1);
      expect(player.security).toHaveLength(choice === "both" ? 3 : 2);
      expect(player.security.map((c) => c.cardId)).toContain(match.cardIds.decoy);
      expect(match.state.memory).toBe(2);
    },
  );
});
