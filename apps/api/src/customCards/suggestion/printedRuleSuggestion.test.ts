import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

async function suggest(request: SuggestCustomScriptRequest) {
  const { script, clauses, isComplete } = await suggestScript({ index, request });
  return {
    script: script === null ? undefined : (JSON.parse(script) as ScriptPiece),
    matches: clauses.map(({ match }) => match),
    isComplete,
  };
}

describe("suggesting a script from printed rules", () => {
  it("asks for a missing DNA cost and keeps both names when the author supplies it", async () => {
    const title = "([DNA Digivolve] [North Tide] + [South Tide])";
    const found = await suggestScript({ index, request: { effectText: title } });
    expect(found).toMatchObject({
      script: null,
      isComplete: false,
      clauses: [{ digivolutionCostRange: { min: 0, max: 0 } }],
    });
    expect((await suggest({ effectText: "([DNA Digivolve] [North Tide] + [South Tide]: Cost 2)" })).isComplete).toBe(
      false,
    );
    const { script } = await suggest({ effectText: "([DNA Digivolve] [North Tide] + [South Tide]: Cost 0)" });
    expect(script?.dnaDigivolveRequirement).toEqual([
      { cost: 0, materials: [{ namesExact: ["North Tide"] }, { namesExact: ["South Tide"] }] },
    ]);
  });

  it.each([
    "[DNA Digivolve] [North Tide]",
    "[DNA Digivolve] [North Tide] + [South Tide]: Cost X",
    "[On Play] Draw an extra card.",
  ])("does not offer a cost as the solution to other wording problems: %s", async (effectText) => {
    expect((await suggestScript({ index, request: { effectText } })).clauses[0]?.digivolutionCostRange).toBeUndefined();
  });

  it("offers only the supported range for a missing alternate digivolution cost", async () => {
    const result = await suggestScript({ index, request: { effectText: "[Digivolve] Red Lv.4" } });
    expect(result.clauses[0]?.digivolutionCostRange).toEqual({ min: 0, max: 14 });
    expect(result.isComplete).toBe(false);
  });

  it.each([true, false])(
    "reads a copy allowance without a rule header before or after a timed action, rule first %s",
    async (first) => {
      const lines = ["You can include up to 50 cards with this card's card number in your deck.", "[On Play] Draw 1."];
      const { script, isComplete } = await suggest({ effectText: (first ? lines : lines.reverse()).join("\n") });
      expect(isComplete).toBe(true);
      expect(script?.effects).toMatchObject([{ trigger: "OnPlay", actions: [{ kind: "Draw", amount: 1 }] }]);
    },
  );

  it("keeps the granting card's turn, source zone and condition alongside its actions", async () => {
    const { script, isComplete } = await suggest({
      effectText:
        "[Your Turn] While you have a Tamer with [Voyage] in its text, this Digimon may digivolve into a [Fleet] trait Digimon card in your hand for a digivolution cost of 3, ignoring digivolution requirements.\n[On Play] Gain 1 memory.",
    });
    expect(isComplete).toBe(true);
    expect(script?.baseGrantedDigivolve).toEqual([
      {
        target: { traits: ["Fleet"] },
        cost: 3,
        ignoreRequirements: true,
        condition: { kind: "tamerHasText", text: "Voyage" },
        sourceZones: ["hand"],
      },
    ]);
    expect(script?.effects).toHaveLength(1);
  });

  it.each<[effectText: string, piece: Partial<ScriptPiece>]>([
    [
      "([Digivolve] Lv 5 or higher Digimon w/ [Tidelord] in name: Cost 4)",
      { digivolutionRequirement: [{ levelMin: 5, names: ["Tidelord"], cost: 4, isAlternate: true }] },
    ],
    [
      "[Digivolve] [Mournmon]: Cost 3",
      { digivolutionRequirement: [{ namesExact: ["Mournmon"], cost: 3, isAlternate: true }] },
    ],
    [
      "[Burst Digivolve] [Mournmon]: Cost 0 by returning 1 [Tide Keeper] to hand",
      {
        digivolutionRequirement: [
          {
            namesExact: ["Mournmon"],
            cost: 0,
            isAlternate: true,
            burstDigivolve: { returnTamerNamesExact: ["Tide Keeper"] },
          },
        ],
      },
    ],
    [
      "[DNA Digivolve] Lv.6 w/[Mournmon] in name + Purple Lv.6: Cost 0",
      {
        dnaDigivolveRequirement: [
          {
            cost: 0,
            materials: [
              { level: 6, names: ["Mournmon"] },
              { color: "Purple", level: 6 },
            ],
          },
        ],
      },
    ],
    [
      "[App Fusion] [Mournmon] & [Tidemon]: Cost 0",
      { appFusionRequirement: [{ names: ["Mournmon", "Tidemon"], cost: 0 }] },
    ],
    [
      "[DigiXros -3] [Mournmon] x [Tidemon]",
      { digiXrosRequirement: [{ materials: [{ names: ["Mournmon"] }, { names: ["Tidemon"] }], count: 3 }] },
    ],
    [
      "[Assembly -4] 3 [Tidal Court] trait cards w/different names",
      {
        assemblyRequirement: [
          { reduceCost: 4, materials: [{ count: 3, traits: ["Tidal Court"], differentNames: true }] },
        ],
      },
    ],
    [
      "[Digivolve] Lv.4 w/[Mournmon] in name and [Tidal Court] trait: Cost 3",
      {
        digivolutionRequirement: [
          { level: 4, names: ["Mournmon"], traits: ["Tidal Court"], cost: 3, isAlternate: true },
        ],
      },
    ],
    [
      "[rule] name: also treated as having [Mournmon].",
      {
        effects: [
          {
            trigger: "Rule",
            actions: [
              {
                kind: "GrantStatic",
                target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
                grant: "name",
                tokens: ["Mournmon"],
                nameContainsOnly: true,
              },
            ],
          },
        ],
      },
    ],
  ])("reads the author's names and numbers in: %s", async (effectText, piece) => {
    expect(await suggest({ effectText })).toEqual({
      script: { effects: [], ...piece },
      matches: ["adapted"],
      isComplete: true,
    });
  });

  it.each([
    "[DNA Digivolve] Lv.4 w/[Tidal Court] trait + Blue Lv.4: Cost 0",
    "[Assembly -4] 3 cards",
    "[DigiXros -2] 2 Tamer cards w/[Tidal Court] trait",
    "＜Decoy (Tidal)＞",
    "＜Decode (Blue Lv.4)＞ (When this Digimon would leave the battle area other than in battle, you may play 1 Red Level 5 Digimon card from its digivolution cards.)",
  ])("gives no script for a rule it cannot hold: %s", async (effectText) => {
    expect(await suggest({ effectText })).toMatchObject({ script: undefined, isComplete: false });
  });

  it("lowers the cost of a printed path for each security card", async () => {
    const { script, isComplete } = await suggest({
      effectText: "[Digivolve] Lv.5 w/[Mournmon] in name: Cost 1 for each of your security cards",
    });
    expect(isComplete).toBe(true);
    expect(script).toMatchObject({
      digivolutionRequirement: [{ level: 5, names: ["Mournmon"], cost: 1, isAlternate: true }],
      effects: [
        {
          trigger: "Static",
          actions: [
            {
              kind: "CostModifier",
              costType: "digivolve",
              mode: "set",
              amount: 0,
              scaling: { per: 1, unit: "security", filter: { controller: "mine" } },
              sourceFilter: { levels: [5], nameOrTrait: [{ tokens: ["Mournmon"], match: "name" }] },
            },
          ],
        },
      ],
    });
  });

  it("keeps the card that a printed path asks the player to control", async () => {
    const { script, isComplete } = await suggest({
      effectText: "[Digivolve] While you have [Tide Keeper], [Mournmon]: Cost 3",
    });
    expect(isComplete).toBe(true);
    expect(script?.digivolutionRequirement).toEqual([
      {
        namesExact: ["Mournmon"],
        cost: 3,
        isAlternate: true,
        controllerControls: { kind: ["Digimon", "Tamer"], namesExact: ["Tide Keeper"], min: 1 },
      },
    ]);
  });

  it("needs no script for a name rule that the match reads from the printed text", async () => {
    expect(await suggest({ effectText: "[Rule] Name: Not treated as including [Mournmon]." })).toMatchObject({
      script: { effects: [] },
      isComplete: true,
    });
  });

  it.each(["＜Use Req. ([Tidefolk] trait)＞", "Use Req. ＜[Tidefolk] trait＞"])(
    "reads both printed forms of a use requirement: %s",
    async (effectText) => {
      const { script, isComplete } = await suggest({ effectText });
      expect(isComplete).toBe(true);
      expect(script?.effects).toMatchObject([
        {
          actions: [
            {
              kind: "WaiveColorRequirement",
              condition: { kind: "youHave", filter: { nameOrTrait: [{ tokens: ["Tidefolk"], match: "trait" }] } },
            },
          ],
        },
      ]);
    },
  );

  it.each([
    "([Digivolve] Lv.2 w/[Tidefolk] trait: Cost 0)",
    "[Digivolve] Lv 2 w/ [Tidefolk] trait: Cost 0",
    "([Digivolve] Lv. 2 w/ [Tidefolk] trait: Cost 0)",
  ])("reads the loosely written requirement %s as the printed form", async (effectText) => {
    const printed = await suggest({ effectText: "[Digivolve] Lv.2 w/[Tidefolk] trait: Cost 0" });

    expect(printed.isComplete).toBe(true);
    expect(await suggest({ effectText })).toEqual(printed);
  });

  it("keeps the text that follows a requirement on the same line", async () => {
    const { script, isComplete } = await suggest({
      effectText:
        "[Digivolve] [Mournmon]: Cost 3＜Blocker＞\n[App Fusion] [Mournmon] & [Tidemon]: Cost 0[On Play] ＜Draw 1＞.",
    });
    expect(isComplete).toBe(true);
    expect(script).toMatchObject({
      effects: [{ trigger: "Static", keywords: [{ keyword: "Blocker" }] }, { trigger: "OnPlay" }],
      digivolutionRequirement: [{ namesExact: ["Mournmon"], cost: 3 }],
      appFusionRequirement: [{ names: ["Mournmon", "Tidemon"] }],
    });
  });

  it("gives one DigiXros requirement at most, because a card plays only its first", async () => {
    const { script, isComplete } = await suggest({ effectText: "[DigiXros -2] [A] x [B]\n[DigiXros -3] [C] x [D]" });
    expect(isComplete).toBe(false);
    expect(script?.digiXrosRequirement).toHaveLength(1);
  });

  it.each([
    "[Hand] [Counter] ＜Blast Digivolve＞ (Your Digimon may digivolve into this card without paying the cost.)",
    "[Hand] [Counter] ＜Blast Digivolve＞ (Your Digimon may digivolve into this card without paying the cost).",
  ])("reads a reminder with other punctuation: %s", async (effectText) => {
    const { script, matches } = await suggest({ effectText });
    expect(matches).toEqual(["exact"]);
    expect(script?.effects).toMatchObject([
      { trigger: "Counter", isFromHand: true, keywords: [{ keyword: "BlastDigivolve" }] },
    ]);
  });

  it("understands the 50-copy rule without an effect", async () => {
    expect(
      await suggest({
        effectText: "[Rule] You can include up to 50 copies of cards with this card's card number in your deck.",
      }),
    ).toEqual({ script: { effects: [] }, matches: ["exact"], isComplete: true });
  });

  it("reads name and trait rules with the author's words", async () => {
    const { script, isComplete } = await suggest({
      effectText: "[Rule] Name: Also treated as [Mournmon]/[Tidemon].\n[Rule] Trait: Has the [Tidal Court] type.",
    });
    expect(isComplete).toBe(true);
    expect(script?.effects).toMatchObject([
      { trigger: "Rule", actions: [{ kind: "GrantStatic", grant: "name", tokens: ["Mournmon", "Tidemon"] }] },
      { trigger: "Rule", actions: [{ kind: "GrantStatic", grant: "trait", tokens: ["Tidal Court"] }] },
    ]);
  });

  it("marks a keyword with a specifier as inherited in the inherited text", async () => {
    const { script } = await suggest({ inheritedEffectText: "＜Partition (Red Lv.4 & [Mournmon])＞" });
    expect(script?.effects).toMatchObject([{ isInherited: true, keywords: [{ keyword: "Partition" }] }]);
  });

  it.each([
    ["[When Digivolving] ＜Recovery +1 (Deck)＞", "WhenDigivolving"],
    [
      "[When Digivolving] ＜Digi-Burst 2＞ (Trash 2 of this Digimon's digivolution cards to activate the effect below.)・Delete 1 of your opponent's Digimon with 8000 DP or less.",
      "WhenDigivolving",
    ],
  ])(
    "reads an official keyword line that official scripts write in more than one way: %s",
    async (effectText, trigger) => {
      const { script, matches } = await suggest({ effectText });
      expect(matches).toEqual(["exact"]);
      expect(script?.effects).toMatchObject([{ trigger }]);
    },
  );
});
