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

function suggest(request: SuggestCustomScriptRequest) {
  const { script, clauses } = suggestScript({ index, request });
  return {
    matches: clauses.map(({ match }) => match),
    effects: script === null ? undefined : (JSON.parse(script) as ScriptPiece).effects,
  };
}

const tidefolk = { match: "trait", tokens: ["Tidefolk"] };

describe("composing printed reactions", () => {
  it("preserves an inherited attack response's cost and turn limit", () => {
    const { effects } = suggest({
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

  it("keeps the condition on the second action across both timings", () => {
    const { effects } = suggest({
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
  ])("leaves unsupported text unresolved in %s", (effectText) => {
    expect(suggest({ effectText }).effects).toBeUndefined();
  });
});

describe("suggesting a script for a known sentence about other cards", () => {
  it("reads a trait and a play cost limit", () => {
    const { matches, effects } = suggest({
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

  it("reads the cards that a reveal adds to the hand", () => {
    const { matches, effects } = suggest({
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

  it("reads the kind of a card next to its trait", () => {
    const { effects } = suggest({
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
  it("runs two joined actions in order", () => {
    const { matches, effects } = suggest({ effectText: "[Main] <Draw 2> and trash 2 cards in your hand." });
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

  it("puts one cost in front of every action it pays for and keeps the author's wording of it", () => {
    const { matches, effects } = suggest({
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

  it("puts a condition only on the action it introduces", () => {
    const { effects } = suggest({
      effectText: "[On Play] <Draw 1>. Then, if you have 2 or more Tamers, gain 1 memory.",
    });
    const [draw, gain] = effects?.[0]?.actions ?? [];
    expect(draw).not.toHaveProperty("condition");
    expect(gain).toMatchObject({
      kind: "GainMemory",
      condition: { kind: "youHave", filter: { kind: ["Tamer"] }, count: 2 },
    });
  });

  it("asks before an optional action that follows a required one", () => {
    const { effects } = suggest({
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
  ])("gives no script for %s", (_reason, body) => {
    expect(suggest({ effectText: `[On Play] ${body}` })).toMatchObject({ effects: undefined, matches: ["similar"] });
  });
});
