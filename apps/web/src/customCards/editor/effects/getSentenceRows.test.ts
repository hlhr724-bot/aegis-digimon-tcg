import type {
  CustomScriptSuggestion,
  SuggestedClause,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { describe, expect, it } from "vitest";
import { getSentenceRows } from "@/customCards/editor/effects/getSentenceRows";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";

const DRAW: CardEffect = { trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] };
const MEMORY: CardEffect = { trigger: "WhenAttacking", actions: [{ kind: "GainMemory", amount: 1 }] };
const JAMMING: CardEffect = {
  trigger: "Static",
  isInherited: true,
  keywords: [{ keyword: "Jamming" }],
  actions: [],
};

function createClause(clause: Partial<SuggestedClause>): SuggestedClause {
  return { section: "effect", text: "Sentence", match: "exact", effectCount: 1, cardIds: [], similar: [], ...clause };
}

const suggestion: CustomScriptSuggestion = {
  script: JSON.stringify({ effects: [DRAW, MEMORY, JAMMING] }),
  isComplete: false,
  clauses: [
    createClause({ text: "Draw" }),
    createClause({ text: "Sing", match: "none", effectCount: 0 }),
    createClause({ text: "Dance", match: "none", effectCount: 0 }),
    createClause({ text: "Memory" }),
    createClause({ text: "Jam", section: "inherited" }),
  ],
};

function readRows(effects: CardEffect[]) {
  const script: CompiledCard = { coverage: "full", residual: [], effects };
  return getSentenceRows({ suggestion, script }).map(({ rows, otherEffectIndexes }) => [
    ...rows.map(({ effectIndexes }) => effectIndexes),
    otherEffectIndexes,
  ]);
}

describe("placing effects next to their sentences", () => {
  it("follows the effect counts of an unchanged suggestion", () => {
    expect(readRows([DRAW, MEMORY, JAMMING])).toEqual([[[0], [], [], [1], []], [[2], []], [[]], [[]], [[]]]);
  });

  it("puts a built effect next to the sentence it was written for", () => {
    const built: CardEffect = { trigger: "Main", description: "Dance", actions: [] };
    expect(readRows([DRAW, MEMORY, JAMMING, built])[0]).toEqual([[0], [], [3], [1], []]);
  });

  it("keeps the actions on repeated sentences separate", () => {
    const sentence = "Everyone sings.";
    const repeated = createClause({ text: sentence, match: "none", effectCount: 0 });
    const script: CompiledCard = {
      coverage: "full",
      residual: [],
      effects: [
        { ...DRAW, description: sentence },
        { ...MEMORY, description: sentence },
      ],
    };
    const [section] = getSentenceRows({
      suggestion: { script: null, isComplete: false, clauses: [repeated, repeated] },
      script,
    });
    expect(section?.rows.map(({ effectIndexes }) => effectIndexes)).toEqual([[0], [1]]);
  });

  it("scopes printed-only text to a single occurrence and section", () => {
    const repeated = createClause({ text: "Smile.", match: "none", effectCount: 0 });
    const script: CompiledCard = {
      coverage: "full",
      residual: [],
      effects: [],
      printedOnlyClauses: [{ section: "effect", text: repeated.text, occurrence: 1 }],
    };
    const input = {
      script: null,
      isComplete: false,
      clauses: [repeated, repeated, createClause({ ...repeated, section: "inherited" })],
    };
    const allRows = getSentenceRows({ suggestion: input, script }).flatMap(({ rows }) => rows);
    expect(allRows.map(isSentenceCovered)).toEqual([false, true, false]);
    const legacy = { ...script, printedOnlyClauses: undefined, printedOnly: [repeated.text] };
    expect(
      getSentenceRows({ suggestion: input, script: legacy }).flatMap(({ rows }) => rows.map(isSentenceCovered)),
    ).toEqual([true, false, false]);
  });

  it("marks a sentence unfinished until its effect does something", () => {
    const empty: CardEffect = { trigger: "Main", description: "Dance", actions: [] };
    const readUnfinished = (effect: CardEffect) =>
      getSentenceRows({ suggestion, script: { coverage: "full", residual: [], effects: [DRAW, effect] } })
        .flatMap(({ rows }) => rows)
        .filter(({ isUnfinished }) => isUnfinished)
        .map(({ clause }) => clause.text);
    expect(readUnfinished(empty)).toEqual(["Dance"]);
    expect(readUnfinished({ ...empty, actions: DRAW.actions })).toEqual([]);
  });

  it("covers a requirement sentence only while the script has the requirement", () => {
    const requirement = { digivolutionRequirement: [{ level: 3, traits: ["Aquatic"], cost: 2, isAlternate: true }] };
    const withRequirement: CustomScriptSuggestion = {
      script: JSON.stringify({ effects: [], ...requirement }),
      isComplete: true,
      clauses: [createClause({ text: "Digivolve", effectCount: 0 })],
    };
    const isCovered = (script: CompiledCard) =>
      getSentenceRows({ suggestion: withRequirement, script }).flatMap(({ rows }) => rows.map(isSentenceCovered));
    const script: CompiledCard = { coverage: "full", residual: [], effects: [] };
    expect(isCovered(script)).toEqual([false]);
    expect(isCovered({ ...script, ...requirement })).toEqual([true]);
  });

  it("keeps a changed effect next to its sentence", () => {
    expect(readRows([{ ...DRAW, trigger: "WhenDigivolving" }, MEMORY])[0]).toEqual([[0], [], [], [1], []]);
  });

  it("puts the Main effect of a Dual Card next to its Option sentence", () => {
    const main: CardEffect = { ...DRAW, trigger: "Main" };
    const dualSuggestion: CustomScriptSuggestion = {
      script: JSON.stringify({ effects: [DRAW, main] }),
      isComplete: true,
      clauses: [createClause({ text: "Draw" }), createClause({ text: "[Main] Draw", section: "option" })],
    };
    const script: CompiledCard = { coverage: "full", residual: [], effects: [DRAW, main] };
    const readSections = (isDual: boolean) =>
      getSentenceRows({ suggestion: dualSuggestion, script, isDual }).flatMap(({ section, rows }) =>
        rows.map(({ effectIndexes }) => [section, ...effectIndexes]),
      );
    expect(readSections(true)).toEqual([
      ["effect", 0],
      ["option", 1],
    ]);
    expect(readSections(false)).toEqual([["effect", 0], ["option"]]);
  });

  it("puts a linked effect next to its link sentence", () => {
    const linked: CardEffect = { ...MEMORY, isLinked: true };
    const linkSuggestion: CustomScriptSuggestion = {
      script: JSON.stringify({ effects: [DRAW, linked] }),
      isComplete: true,
      clauses: [createClause({ text: "Draw" }), createClause({ text: "Memory", section: "link" })],
    };
    const script: CompiledCard = { coverage: "full", residual: [], effects: [DRAW, linked] };
    expect(
      getSentenceRows({ suggestion: linkSuggestion, script }).flatMap(({ section, rows }) =>
        rows.map(({ effectIndexes }) => [section, ...effectIndexes]),
      ),
    ).toEqual([
      ["effect", 0],
      ["link", 1],
    ]);
  });

  it("lists effects that fit no sentence apart", () => {
    const effects = [DRAW, MEMORY, JAMMING, DRAW, DRAW, DRAW];
    expect(readRows(effects)[0]).toEqual([[0], [3], [4], [1], [5]]);
  });
});
