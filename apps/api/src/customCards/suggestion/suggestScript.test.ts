import { beforeAll, describe, expect, it, vi } from "vitest";
import { requireCardDefinition } from "@aegis/shared/cards/registry";
import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

async function suggest(request: SuggestCustomScriptRequest) {
  const suggestion = await suggestScript({ index, request });
  const script = suggestion.script === null ? undefined : (JSON.parse(suggestion.script) as ScriptPiece);
  return { ...suggestion, script, matches: suggestion.clauses.map(({ match }) => match) };
}

describe("suggesting a script from card text", () => {
  it("combines official clauses from all three sections", async () => {
    const { script, matches, isComplete } = await suggest({
      effectText: "<Blocker>\n[on play] <draw 1>",
      inheritedEffectText: "<Jamming>",
      securityEffectText: "[Security] Play this card without paying the cost.",
    });
    expect(matches).toEqual(["exact", "exact", "exact", "exact"]);
    expect(isComplete).toBe(true);
    expect(script?.effects).toMatchObject([
      { trigger: "Static", keywords: [{ keyword: "Blocker" }] },
      { trigger: "OnPlay", actions: [{ kind: "Draw", amount: 1 }] },
      { trigger: "Static", isInherited: true, keywords: [{ keyword: "Jamming" }] },
      { trigger: "Security", isSecurity: true },
    ]);
  });

  it("reads a face-up security effect of the main text next to a security check", async () => {
    const { script, isComplete } = await suggest({
      effectText: "[Security] [All Turns] All of your [Royal Base] trait Digimon get +1000 DP.",
      securityEffectText: "[Security] ＜Draw 1＞.",
    });
    expect(isComplete).toBe(true);
    expect(script?.effects).toMatchObject([
      { trigger: "AllTurns", isSecurity: true, actions: [{ kind: "ModifyDP", amount: 1000 }] },
      { trigger: "Security", isSecurity: true, actions: [{ kind: "Draw", amount: 1 }] },
    ]);
  });

  it("changes the name and numbers of a digivolution cost that official cards vary", async () => {
    const { script, matches } = await suggest({ effectText: "[Digivolve] Lv.4 w/[Tidal Court] trait: Cost 6" });
    expect(matches).toEqual(["adapted"]);
    expect(script).toEqual({
      effects: [],
      digivolutionRequirement: [{ level: 4, traits: ["Tidal Court"], cost: 6, isAlternate: true }],
    });
  });

  it("uses a printed draw amount even when no official clause uses it at that timing", async () => {
    const { script, isComplete } = await suggest({ effectText: "[On Deletion] ＜Draw 3＞." });
    expect(isComplete).toBe(true);
    expect(script?.effects).toEqual([
      { trigger: "OnDeletion", actions: [{ kind: "Draw", controller: "mine", amount: 3 }] },
    ]);
  });

  it("offers similar official clauses when it cannot prove a script", async () => {
    const { script, clauses, isComplete } = await suggest({
      effectText: "[On Play] Delete 2 of your opponent's Digimon at random.",
    });
    expect(script).toBeUndefined();
    expect(isComplete).toBe(false);
    expect(clauses).toMatchObject([{ match: "similar", cardIds: [] }]);
    expect(clauses[0]?.similar).toHaveLength(3);
  });

  it("does not offer another timing in place of a move when only the action is unclear", async () => {
    const { clauses, isComplete } = await suggest({ effectText: "[When Moving] Draw an extra card at random." });
    expect(isComplete).toBe(false);
    expect(clauses[0]?.similar.every(({ text }) => text.startsWith("[When Moving]"))).toBe(true);
  });

  it("offers the closest official wording first even under another timing", async () => {
    const { clauses } = await suggest({
      effectText: "[All Turns] [Once Per Turn] When an opponent's Digimon is deleted, gain 1 memory.",
    });
    expect(clauses).toMatchObject([{ match: "similar" }]);
    expect(clauses[0]?.similar[0]?.cardIds).toContain("ST7-05");
  });

  it("puts a new name into a wording that few official cards vary", async () => {
    const effectText = "[Start of Your Main Phase] If you have [Tidal Court]/[Calumon], gain 1 memory.";
    const { script, matches, isComplete } = await suggest({ effectText });
    expect({ matches, isComplete }).toEqual({ matches: ["adapted"], isComplete: true });
    expect(script?.effects).toMatchObject([
      {
        trigger: "StartOfYourMainPhase",
        condition: {
          kind: "youHave",
          filter: { nameOrTrait: [{ tokens: ["Calumon", "Tidal Court"], match: "nameExact" }] },
        },
        actions: [{ kind: "GainMemory", amount: 1 }],
      },
    ]);
  });

  it("gives a known body the effects of the author's timings", async () => {
    const { script, clauses, isComplete } = await suggest({
      effectText: "[On Play] [When Digivolving] Return 1 of your opponent's level 4 or lower Digimon to the hand.",
    });
    const actions = [
      {
        kind: "Return",
        target: {
          filter: { controller: "opponent", kind: ["Digimon"], levelComparison: { op: "lte", value: 4 } },
          count: 1,
        },
        to: "hand",
      },
    ];
    expect(isComplete).toBe(true);
    expect(clauses).toMatchObject([{ match: "combined", effectCount: 2 }]);
    expect(script?.effects).toEqual([
      { trigger: "OnPlay", actions },
      { trigger: "WhenDigivolving", actions },
    ]);
  });

  it("runs the known parts of a sentence in order within one effect", async () => {
    const { script, clauses } = await suggest({
      inheritedEffectText:
        "[When Attacking] [Once Per Turn] Delete 1 of your opponent's Digimon with 9000 DP or less, then gain 9 memory.",
    });
    expect(clauses).toMatchObject([{ match: "combined", effectCount: 1 }]);
    expect(script?.effects).toMatchObject([
      {
        trigger: "WhenAttacking",
        frequency: "OncePerTurn",
        isInherited: true,
        actions: [
          { kind: "Delete", target: { filter: { dp: { op: "lte", value: 9000 } } } },
          { kind: "GainMemory", amount: 9 },
        ],
      },
    ]);
  });

  it.each([
    "[On Play] You may trash 1 card in your hand. If you do, gain 1 memory.",
    "[On Play] By trashing 1 card in your hand, ＜Draw 2＞. Then, gain 1 memory.",
    "[On Play] If you have a Tamer in play, gain 1 memory. Then, ＜Draw 1＞.",
    "[Your Turn] When this Digimon attacks, gain 1 memory. Then, ＜Draw 1＞.",
    "[On Play] Place this card in the battle area.",
    "[On Play] This Digimon gets +3000 DP.",
  ])("does not combine conditional or timing-bound wording: %s", async (effectText) => {
    expect((await suggest({ effectText })).script).toBeUndefined();
  });

  it("keeps the known clauses when another clause is unknown", async () => {
    const { script, matches, isComplete } = await suggest({
      effectText: "<Blocker>\n[Main] Shuffle your hand into the sun.",
    });
    expect(matches).toEqual(["exact", "none"]);
    expect(isComplete).toBe(false);
    expect(script?.effects).toHaveLength(1);
  });

  it("counts the effects of each clause in script order", async () => {
    const { script, clauses } = await suggest({
      effectText: "[Digivolve] Lv.4 w/[Tidal Court] trait: Cost 6\n<Blocker>\n[Main] Shuffle your hand into the sun.",
      inheritedEffectText: "[When Attacking] [Once Per Turn] <Draw 1>.",
    });
    expect(clauses.map(({ effectCount }) => effectCount)).toEqual([0, 1, 0, 1]);
    expect(script?.effects.map(({ trigger }) => trigger)).toEqual(["Static", "WhenAttacking"]);
  });

  it("reports the clauses that no longer fit in a valid script as having no script", async () => {
    const { script, clauses, isComplete } = await suggest({ effectText: "[On Play] <Draw 1>\n".repeat(150) });
    const kept = clauses.filter(({ match }) => match === "exact");
    expect(isComplete).toBe(false);
    expect(kept.length).toBeLessThan(150);
    expect(script?.effects).toHaveLength(kept.length);
    expect(clauses.reduce((sum, { effectCount }) => sum + effectCount, 0)).toBe(kept.length);
  });

  it("reads only the first clauses of a very long text and lets other work run in between", async () => {
    let turns = 0;
    const timer = setInterval(() => (turns += 1), 0);
    const { clauses, isComplete } = await suggest({
      effectText: "[On Play] Delete the sun.\n".repeat(suggestionLimits.clausesMax - 1) + "<Blocker>\n<Jamming>",
    });
    clearInterval(timer);
    expect(turns).toBeGreaterThan(1);
    expect(isComplete).toBe(false);
    expect(clauses).toHaveLength(suggestionLimits.clausesMax + 1);
    expect(clauses.slice(-2).map(({ text, match }) => [text, match])).toEqual([
      ["<Blocker>", "exact"],
      ["<Jamming>", "none"],
    ]);
  });

  it("reads the Option side from official Option wordings and runs it as Main effects", async () => {
    const { script, clauses, isComplete } = await suggest({
      effectText: "[When Digivolving] <Draw 1>.",
      optionEffectText:
        "＜Use Req. ([DATA SQUAD] trait)＞\n[Main] Delete 1 of your opponent's Digimon.\n＜Arts Digivolve＞",
    });
    expect(clauses.map(({ section, match, effectCount }) => [section, match, effectCount])).toEqual([
      ["effect", "exact", 1],
      ["option", "exact", 1],
      ["option", "exact", 1],
      ["option", "exact", 0],
    ]);
    expect(isComplete).toBe(true);
    expect(script?.effects).toMatchObject([
      { trigger: "WhenDigivolving" },
      { trigger: "Static", actions: [{ kind: "WaiveColorRequirement" }] },
      { trigger: "Main", actions: [{ kind: "Delete" }] },
    ]);
  });

  it("does not run a Digimon-side Main sentence of a Dual Card as its Option side", async () => {
    const sentence = "[Main] Delete 1 of your opponent's Digimon.";
    expect((await suggest({ effectText: sentence })).matches).toEqual(["exact"]);
    expect((await suggest({ effectText: sentence, optionEffectText: sentence })).matches).toEqual(["none", "exact"]);
  });

  it.each(["BT25-085", "BT26-056", "BT27-032", "BT27-035"])(
    "gives the official Dual Card %s back both sides",
    async (cardId) => {
      const { effectText, inheritedEffectText, optionEffect } = requireCardDefinition(cardId);
      const { clauses } = await suggest({ effectText, inheritedEffectText, optionEffectText: optionEffect });
      expect(clauses.filter(({ section }) => section === "option").map(({ match }) => match)).not.toContain("none");
    },
  );

  it("marks link effects", async () => {
    const { script, clauses, isComplete } = await suggest({
      effectText: "[On Play] <Draw 1>.",
      linkEffectText: "<Raid>\n[When Linking] Delete 1 of your opponent's Digimon with 4000 DP or less.",
    });
    expect(clauses.map(({ section, match }) => [section, match])).toEqual([
      ["effect", "exact"],
      ["link", "exact"],
      ["link", "exact"],
    ]);
    expect(isComplete).toBe(true);
    expect(script).toMatchObject({
      effects: [
        { trigger: "OnPlay" },
        { trigger: "Static", isLinked: true, keywords: [{ keyword: "Raid" }] },
        { trigger: "WhenLinking", isLinked: true, actions: [{ kind: "Delete" }] },
      ],
    });
    expect(script?.effects[0]).not.toHaveProperty("isLinked");
  });

  it("combines a known body with an official link timing", async () => {
    const { script, matches } = await suggest({
      linkEffectText: "[When Linking] Return 1 of your opponent's level 4 or lower Digimon to the hand.",
    });
    expect(matches).toEqual(["combined"]);
    expect(script?.effects).toMatchObject([{ trigger: "WhenLinking", isLinked: true, actions: [{ kind: "Return" }] }]);
  });

  it("returns no script for empty text", async () => {
    expect(await suggest({ effectText: "  " })).toMatchObject({ script: undefined, clauses: [], isComplete: false });
  });

  it("gives an official card back the same digivolution costs, keywords and effects", async () => {
    const { effectText, inheritedEffectText } = requireCardDefinition("AD1-004");
    const { script, isComplete } = await suggest({ effectText, inheritedEffectText });
    expect(isComplete).toBe(true);
    expect(script?.digivolutionRequirement).toMatchObject([{ cost: 3 }, { cost: 3 }]);
    expect(script?.effects.map(({ trigger }) => trigger)).toEqual([
      "Static",
      "Static",
      "OnPlay",
      "WhenDigivolving",
      "AllTurns",
      "EndOfYourTurn",
      "WhenAttacking",
    ]);
  });
});
