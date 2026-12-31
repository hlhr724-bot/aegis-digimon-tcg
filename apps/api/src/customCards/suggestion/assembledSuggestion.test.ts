import { beforeAll, describe, expect, it, vi } from "vitest";
import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

async function suggest(request: SuggestCustomScriptRequest) {
  const { script, clauses } = await suggestScript({ index, request });
  return {
    matches: clauses.map(({ match }) => match),
    effects: script === null ? undefined : (JSON.parse(script) as ScriptPiece).effects,
  };
}

const tidefolk = { match: "trait", tokens: ["Tidefolk"] };

describe("composing printed reactions", () => {
  it.each(["draw 1", "Draw 1 card.", "<Draw 1>", "＜Draw 1＞.", "draw a card", "Draw one", "Draw +1"])(
    "combines a single move trigger with %s",
    async (wording) => {
      expect((await suggest({ effectText: "[When Moving] " + wording })).effects).toEqual([
        { trigger: "WhenMoving", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] },
      ]);
    },
  );

  it("keeps an optional draw optional", async () => {
    expect((await suggest({ effectText: "[When Moving] You may draw 2 cards." })).effects).toEqual([
      { trigger: "WhenMoving", actions: [{ kind: "Draw", controller: "mine", amount: 2, optional: true }] },
    ]);
  });

  it("preserves a new event combination, a common use limit, and the inherited section", async () => {
    const { effects } = await suggest({
      inheritedEffectText: "[When Moving][On Deletion][Once Per Turn] Draw 2 cards.",
    });
    expect(effects).toMatchObject(
      ["WhenMoving", "OnDeletion"].map((trigger) => ({
        trigger,
        frequency: "OncePerTurn",
        isInherited: true,
        actions: [{ kind: "Draw", controller: "mine", amount: 2 }],
      })),
    );
    expect(effects?.[0]?.sharedUseKey).toBeTruthy();
    expect(effects?.[0]?.sharedUseKey).toEqual(effects?.[1]?.sharedUseKey);
  });

  it("keeps a new timing on a learned effect body without finding an identical card", async () => {
    expect((await suggest({ effectText: "[When Moving] Delete 1 of your opponent's Digimon." })).effects).toMatchObject(
      [{ trigger: "WhenMoving", actions: [{ kind: "Delete", target: { filter: { controller: "opponent" } } }] }],
    );
  });

  it("preserves the opponent as the player drawing on a link trigger", async () => {
    expect((await suggest({ linkEffectText: "[When Linking] Your opponent draws 2 cards." })).effects).toMatchObject([
      { trigger: "WhenLinking", isLinked: true, actions: [{ kind: "Draw", controller: "opponent", amount: 2 }] },
    ]);
  });

  it.each([
    { terms: "with the cost reduced by 2", price: { payCost: true, reduceCostBy: 2 } },
    { terms: "without paying the cost", price: { payCost: false } },
  ])("reads linked cards, the suspended Tamer and a card to play or use $terms", async ({ terms, price }) => {
    const { matches, effects } = await suggest({
      effectText: `[Your Turn] When [Tidefolk] trait cards link to any of your Digimon, by suspending this Tamer, you may play or use 1 [Tidefolk] trait card from your hand ${terms}.`,
    });
    const cards = { controller: "mine", nameOrTrait: [tidefolk] };
    const payment = { from: ["hand"], ...price, optional: true };
    expect(matches).toEqual(["combined"]);
    expect(effects).toEqual([
      {
        trigger: "YourTurn",
        actions: [
          {
            kind: "SubTrigger",
            event: "whenLinked",
            sourceFilter: { controller: "mine", kind: ["Digimon"] },
            linkedCardFilter: { nameOrTrait: [tidefolk] },
            actions: [
              {
                kind: "Modal",
                choose: 1,
                options: [
                  [
                    {
                      kind: "PlayWithoutCost",
                      target: { filter: { ...cards, kind: ["Digimon", "Tamer"] }, count: 1 },
                      ...payment,
                    },
                  ],
                  [{ kind: "UseOptionWithoutCost", filter: { ...cards, kind: ["Option"] }, ...payment }],
                ],
                cost: {
                  kind: "suspend",
                  target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
                  raw: "by suspending this Tamer",
                },
                optional: true,
                abortOnDecline: true,
              },
            ],
          },
        ],
      },
    ]);
  });

  it.each([
    "[Your Turn] When other [Tidefolk] trait cards link to any of your Digimon, gain 1 memory.",
    "[Your Turn] When [Tidefolk] trait cards link to any of your opponent's Digimon, gain 1 memory.",
    "[Your Turn] When [Tidefolk] trait cards link to any of your Tamers, gain 1 memory.",
    "[On Play] You may play or use 2 [Tidefolk] trait cards from your hand with the cost reduced by 2.",
    "[On Play] You may play or use 1 [Tidefolk] trait card from your opponent's hand with the cost reduced by 2.",
    "[When Moving] draw 1 unless a Tamer is in play",
    "[When Moving] draw 0",
    "[When Moving][Unknown] draw 1",
    "[When Moving][When Moving] draw 1",
    "[Digivolve] Draw 1.",
    "[All Turns] draw 1",
  ])("does not invent a move action or ignore an extra condition in %s", async (effectText) => {
    expect((await suggestScript({ index, request: { effectText } })).isComplete).toBe(false);
  });

  it.each([
    "[On Deletion] By returning 1 [Harbor] and 1 [Harbor] from your trash to the bottom of the deck, you may play 1 [Fleet] from your hand or trash without paying the cost.",
    "[On Play] Activate the effect below. Then, for every 0 placed [Beacon] in your battle area, activate it again.\n-Delete 1 of your opponent's Digimon.",
    "[All Turns] All of your [Fleet] trait Digimon gain <Blocker> and <New Power>.",
    "[Your Turn] When <Alliance> would suspend 1 of your Digimon, you may suspend 1 of your opponent's Digimon instead.",
    "[Your Turn] When one of your [Fleet] trait Digimon attacks, <Delay>.\n-You may use 2 Option cards with a use cost of 7 from your trash ignoring color requirements and without paying the cost.",
    "[On Play] Search your security stack. Among it, you may place 1 [Beacon] in the battle area or play 1 [Fleet] trait Tamer card without paying the cost. Then, shuffle your security stack. If this effect placed or played cards, <Recovery +1> and gain 3 memory.",
    "[When Attacking] This Digimon may digivolve into a [Fleet] trait Digimon card in your trash ignoring color requirements. For every 2 colors among your 7 use cost Option cards in your trash, reduce this effect's paid cost by 1.",
  ])("does not silently drop a restriction, cost or second action: %s", async (effectText) => {
    const result = await suggestScript({ index, request: { effectText } });
    expect(result.isComplete).toBe(false);
    expect(result.script).toBeNull();
  });

  it("preserves an inherited attack response's cost and turn limit", async () => {
    const { effects } = await suggest({
      inheritedEffectText:
        "[Opponent's Turn][Once Per Turn] When one of your opponent's Digimon attacks, by deleting 1 of your other [Tidefolk] trait Digimon or Tamers, end the attack.",
    });
    expect(effects).toMatchObject([
      {
        trigger: "OpponentsTurn",
        isInherited: true,
        frequency: "OncePerTurn",
        actions: [
          {
            kind: "SubTrigger",
            event: "whenOpponentAttacks",
            actions: [
              {
                kind: "EndAttack",
                optional: true,
                abortOnDecline: true,
                cost: {
                  kind: "deleteOwn",
                  raw: "by deleting 1 of your other [Tidefolk] trait Digimon or Tamers",
                  target: {
                    count: 1,
                    filter: {
                      controller: "mine",
                      excludeSelf: true,
                      kind: ["Digimon", "Tamer"],
                      nameOrTrait: [tidefolk],
                    },
                  },
                },
              },
            ],
          },
        ],
      },
    ]);
  });

  it("keeps the condition on the second action across both timings", async () => {
    const { effects } = await suggest({
      effectText:
        "[On Play][When Digivolving] You may play 1 [Tidefolk] trait Tamer card from your trash without paying the cost. Then, if you have 2 or more Tamers, delete 1 of your Tamers.",
    });
    expect(effects?.map(({ trigger }) => trigger)).toEqual(["OnPlay", "WhenDigivolving"]);
    for (const { actions } of effects ?? []) {
      expect(actions[0]).not.toHaveProperty("condition");
      expect(actions[1]).toMatchObject({
        kind: "Delete",
        condition: { kind: "youHave", count: 2 },
        target: { filter: { controller: "mine", kind: ["Tamer"] }, count: 1 },
      });
    }
  });

  it.each([
    "[Start of Your Turn] If your battle area has 3 or more placed [Tide Beacon]s, you win the game unless the opponent has a Tamer.",
    "[On Play] Delete 1 of your opponent's level 4 or lower Digimon. For each placed [Tide Beacon] in your battle area, add 2 to this effect's level maximum.",
    "[All Turns] When any of your Tamers are deleted, you may place 1 [Tide Beacon] from your hand in the battle area. Then, invent a token.",
    "[On Play] You may place 1 [Tide Beacon] from your opponent's trash in the battle area.",
    "When trashed from the security stack, you may play this card without paying the cost if you have 2 Tamers.",
    "[On Play] " + "gain 1 memory and ".repeat(35) + "open a portal.",
  ])("leaves unsupported text unresolved in %s", async (effectText) => {
    expect((await suggest({ effectText })).effects).toBeUndefined();
  });
});

describe("suggesting a script for a known sentence about other cards", () => {
  it("reads a trait and a play cost limit", async () => {
    const { matches, effects } = await suggest({
      securityEffectText:
        "[Security] You may play 1 [Tidefolk] trait card with a play cost of 5 or less from your hand or trash without paying the cost.",
    });
    expect(matches).toEqual(["combined"]);
    expect(effects).toMatchObject([
      {
        trigger: "Security",
        isSecurity: true,
        actions: [
          {
            kind: "PlayWithoutCost",
            target: { filter: { controller: "mine", nameOrTrait: [tidefolk], playCostLte: 5 }, count: 1 },
            from: ["hand", "trash"],
            payCost: false,
            optional: true,
          },
        ],
      },
    ]);
  });

  it("reads the cards that a reveal adds to the hand", async () => {
    const { matches, effects } = await suggest({
      effectText:
        "[On Play] Reveal the top 3 cards of your deck. Add 1 [Tidefolk] trait card among them to the hand. Trash the rest.",
    });
    expect(matches).toEqual(["combined"]);
    expect(effects).toMatchObject([
      {
        trigger: "OnPlay",
        actions: [
          {
            kind: "RevealAdd",
            revealCount: 3,
            add: [{ count: 1, to: "hand", filter: { nameOrTrait: [tidefolk] } }],
            rest: "trash",
          },
        ],
      },
    ]);
  });

  it("reads the kind of a card next to its trait", async () => {
    const { effects } = await suggest({
      effectText:
        "[On Deletion] You may play 1 Tamer card with the [Tidefolk] trait from your hand without paying the cost.",
    });
    expect(effects).toMatchObject([
      {
        trigger: "OnDeletion",
        actions: [{ kind: "PlayWithoutCost", target: { filter: { kind: ["Tamer"], nameOrTrait: [tidefolk] } } }],
      },
    ]);
  });
});

describe("suggesting a script for a new combination of known parts", () => {
  it("runs two joined actions in order", async () => {
    const { matches, effects } = await suggest({ effectText: "[Main] <Draw 2> and trash 2 cards in your hand." });
    expect(matches).toEqual(["combined"]);
    expect(effects).toMatchObject([
      {
        trigger: "Main",
        actions: [
          { kind: "Draw", amount: 2 },
          { kind: "Trash", target: { filter: { controller: "mine", zone: "hand" }, count: 2 } },
        ],
      },
    ]);
  });

  it("puts one cost in front of every action it pays for and keeps the author's wording of it", async () => {
    const { matches, effects } = await suggest({
      effectText:
        "[Start of Your Main Phase] By trashing 1 card with the [Tidefolk] trait or [Mournmon] in its text from your hand, <Draw 1> and gain 1 memory.",
    });
    expect(matches).toEqual(["combined"]);
    expect(effects).toMatchObject([
      {
        trigger: "StartOfYourMainPhase",
        actions: [
          {
            kind: "CostGatedBlock",
            optional: true,
            abortOnDecline: true,
            cost: {
              kind: "trash",
              raw: "By trashing 1 card with the [Tidefolk] trait or [Mournmon] in its text from your hand",
              target: {
                count: 1,
                filter: { zone: "hand", nameOrTrait: [tidefolk, { match: "text", tokens: ["Mournmon"] }] },
              },
            },
            actions: [
              { kind: "Draw", amount: 1 },
              { kind: "GainMemory", amount: 1 },
            ],
          },
        ],
      },
    ]);
  });

  it("puts a condition only on the action it introduces", async () => {
    const { effects } = await suggest({
      effectText: "[On Play] <Draw 1>. Then, if you have 2 or more Tamers, gain 1 memory.",
    });
    const [draw, gain] = effects?.[0]?.actions ?? [];
    expect(draw).not.toHaveProperty("condition");
    expect(gain).toMatchObject({
      kind: "GainMemory",
      condition: { kind: "youHave", filter: { kind: ["Tamer"] }, count: 2 },
    });
  });

  it("asks before an optional action that follows a required one", async () => {
    const { effects } = await suggest({
      effectText:
        "[On Play] Trash the top 3 cards of your deck. Then, you may delete 1 of your opponent's level 4 or lower Digimon.",
    });
    const [trash, remove] = effects?.[0]?.actions ?? [];
    expect(trash).toMatchObject({ kind: "TrashTopDeck", amount: 3 });
    expect(trash).not.toHaveProperty("optional");
    expect(remove).toMatchObject({
      kind: "Delete",
      optional: true,
      target: { filter: { controller: "opponent", levelComparison: { op: "lte", value: 4 } }, count: 1 },
    });
  });

  it.each([
    ["a condition that may cover the next sentence", "If you have 2 or more Tamers, gain 1 memory. Then, <Draw 1>."],
    ["a cost in the middle of a chain", "<Draw 1>. Then, by trashing 1 card in your hand, gain 1 memory."],
    ["a cost with a second sentence", "By trashing 1 card in your hand, <Draw 2>. Then, gain 1 memory."],
    ["a reference to an earlier choice", "You may trash 1 card in your hand. If you do, <Draw 2>."],
    ["an unknown part", "<Draw 1> and shuffle 2 cards into the tide."],
    ["an unknown description of cards", "<Draw 1> and trash 2 soaked cards in your hand."],
  ])("gives no script for %s", async (_reason, body) => {
    expect(await suggest({ effectText: `[On Play] ${body}` })).toMatchObject({
      effects: undefined,
      matches: ["similar"],
    });
  });
});
