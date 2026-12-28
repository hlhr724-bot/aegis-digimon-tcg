import { beforeAll, describe, expect, it, vi } from "vitest";
import { requireCardDefinition } from "@aegis/shared/cards/registry";
import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

let index: SuggestionIndex;

beforeAll(async () => {
  index = await getSuggestionIndex();
});

function suggest(request: SuggestCustomScriptRequest) {
  const suggestion = suggestScript({ index, request });
  const script = suggestion.script === null ? undefined : (JSON.parse(suggestion.script) as ScriptPiece);
  return { ...suggestion, script, matches: suggestion.clauses.map(({ match }) => match) };
}

describe("suggesting a script from card text", () => {
  it("combines official clauses from all three sections", () => {
    const { script, matches, isComplete } = suggest({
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

  it("changes the name and numbers of a digivolution cost that official cards vary", () => {
    const { script, matches } = suggest({ effectText: "[Digivolve] Lv.4 w/[Tidal Court] trait: Cost 6" });
    expect(matches).toEqual(["adapted"]);
    expect(script).toEqual({
      effects: [],
      digivolutionRequirement: [{ level: 4, traits: ["Tidal Court"], cost: 6, isAlternate: true }],
    });
  });

  it("offers similar official clauses without a script when it cannot prove a number may change", () => {
    const { script, clauses, isComplete } = suggest({ effectText: "[On Play] Gain 9 memory." });
    expect(script).toBeUndefined();
    expect(isComplete).toBe(false);
    expect(clauses).toMatchObject([{ match: "similar", cardIds: [] }]);
    expect(clauses[0]?.similar).toHaveLength(3);
    expect(clauses[0]?.similar[0]).toEqual({ text: "[On Play] Gain 1 memory.", cardIds: ["BT6-084"] });
  });

  it("keeps the known clauses when another clause is unknown", () => {
    const { script, matches, isComplete } = suggest({
      effectText: "<Blocker>\n[Main] Shuffle your hand into the sun.",
    });
    expect(matches).toEqual(["exact", "none"]);
    expect(isComplete).toBe(false);
    expect(script?.effects).toHaveLength(1);
  });

  it("counts the effects of each clause in script order", () => {
    const { script, clauses } = suggest({
      effectText: "[Digivolve] Lv.4 w/[Tidal Court] trait: Cost 6\n<Blocker>\n[Main] Shuffle your hand into the sun.",
      inheritedEffectText: "[When Attacking] [Once Per Turn] <Draw 1>.",
    });
    expect(clauses.map(({ effectCount }) => effectCount)).toEqual([0, 1, 0, 1]);
    expect(script?.effects.map(({ trigger }) => trigger)).toEqual(["Static", "WhenAttacking"]);
  });

  it("reports the clauses that no longer fit in a valid script as having no script", () => {
    const { script, clauses, isComplete } = suggest({ effectText: "[On Play] <Draw 1>\n".repeat(150) });
    const kept = clauses.filter(({ match }) => match === "exact");
    expect(isComplete).toBe(false);
    expect(kept.length).toBeLessThan(150);
    expect(script?.effects).toHaveLength(kept.length);
    expect(clauses.reduce((sum, { effectCount }) => sum + effectCount, 0)).toBe(kept.length);
  });

  it("returns no script for empty text", () => {
    expect(suggest({ effectText: "  " })).toMatchObject({ script: undefined, clauses: [], isComplete: false });
  });

  it("gives an official card back the same digivolution costs, keywords and effects", () => {
    const { effectText, inheritedEffectText } = requireCardDefinition("AD1-004");
    const { script, isComplete } = suggest({ effectText, inheritedEffectText });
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
