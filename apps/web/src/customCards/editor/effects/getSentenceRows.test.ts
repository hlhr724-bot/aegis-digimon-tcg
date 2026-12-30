import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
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
  return {
    section: CustomTextSection.EFFECT.value,
    text: "Sentence",
    match: CustomClauseMatch.EXACT.value,
    effectCount: 1,
    cardIds: [],
    similar: [],
    ...clause,
  };
}

const suggestion: CustomScriptSuggestion = {
  script: JSON.stringify({ effects: [DRAW, MEMORY, JAMMING] }),
  isComplete: false,
  clauses: [
    createClause({ text: "Draw" }),
    createClause({ text: "Sing", match: CustomClauseMatch.NONE.value, effectCount: 0 }),
    createClause({ text: "Dance", match: CustomClauseMatch.NONE.value, effectCount: 0 }),
    createClause({ text: "Memory" }),
    createClause({ text: "Jam", section: CustomTextSection.INHERITED.value }),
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
  it("reserves a digivolution for its own sentence after a copy limit and rejects stale targets", () => {
    const script: CompiledCard = {
      coverage: "full",
      residual: [],
      effects: [],
      digivolutionRequirement: [{ namesExact: ["Mournmon"], cost: 3, isAlternate: true }],
    };
    const input: CustomScriptSuggestion = {
      script: JSON.stringify(script),
      isComplete: true,
      clauses: [
        createClause({
          text: "You can include up to 50 cards with this card's card number in your deck.",
          effectCount: 0,
        }),
        createClause({
          text: "[Digivolve] [Mournmon]: Cost 3",
          effectCount: 0,
          requirementCounts: { digivolutionRequirement: 1 },
        }),
      ],
    };
    const rows = getSentenceRows({ suggestion: input, script })[0]!.rows;
    expect(rows.map((row) => row.requirements.length)).toEqual([0, 1]);
    expect(rows.map(isSentenceCovered)).toEqual([true, true]);
    const stale = { ...script, digivolutionRequirement: [{ namesExact: ["Mistmon"], cost: 3, isAlternate: true }] };
    expect(getSentenceRows({ suggestion: input, script: stale })[0]!.rows.map(isSentenceCovered)).toEqual([
      true,
      false,
    ]);
  });

  it.each([1, 2])("reserves a repeated active rule before binding printed-only entries (%i stored)", (count) => {
    const text = "[Digivolve] [Mournmon]: Cost 3";
    const requirement = { namesExact: ["Mournmon"], cost: 3, isAlternate: true };
    const clause = createClause({ text, effectCount: 0, requirementCounts: { digivolutionRequirement: 1 } });
    const script: CompiledCard = {
      coverage: "full",
      residual: [],
      effects: [],
      digivolutionRequirement: Array.from({ length: count }, () => requirement),
      printedOnlyClauses: [{ section: CustomTextSection.EFFECT.value, text, occurrence: 0 }],
    };
    const input = {
      isComplete: true,
      clauses: [clause, clause],
      script: JSON.stringify({ effects: [], digivolutionRequirement: [requirement, requirement] }),
    };
    const rows = getSentenceRows({ script, suggestion: input })[0]!.rows;
    expect(rows.map((row) => row.requirements.length)).toEqual([count - 1, 1]);
    expect(rows[1]!.requirements[0]!.start).toBe(0);
    expect(rows.map(isSentenceCovered)).toEqual([true, true]);
  });

  it.each([
    { printedOnly: 0, stored: ["mournmon"], owners: [1] },
    { printedOnly: 1, stored: ["mournmon"], owners: [0] },
    { printedOnly: 0, stored: ["mournmon", "Mournmon"], owners: [0, 1] },
    { printedOnly: 1, stored: ["mournmon", "Mournmon"], owners: [1, 0] },
    { printedOnly: 1, stored: ["Mournmon", "mournmon"], owners: [0, 1] },
  ])(
    "binds the rules stored as $stored to the active copy first when copy $printedOnly is printed only",
    ({ printedOnly, stored, owners }) => {
      const text = "[Digivolve] [mournmon]: Cost 3";
      const createRule = (name: string) => ({ namesExact: [name], cost: 3, isAlternate: true });
      const clause = { text, effectCount: 0, requirementCounts: { digivolutionRequirement: 1 } };
      const script: CompiledCard = {
        coverage: "full",
        residual: [],
        effects: [],
        digivolutionRequirement: stored.map(createRule),
        printedOnlyClauses: [{ section: CustomTextSection.EFFECT.value, text, occurrence: printedOnly }],
      };
      const input = {
        isComplete: true,
        clauses: [createClause(clause), createClause(clause)],
        script: JSON.stringify({ effects: [], digivolutionRequirement: ["Mournmon", "Mournmon"].map(createRule) }),
      };
      const { rows } = getSentenceRows({ script, suggestion: input })[0]!;
      const starts = rows.map(({ requirements, missingDetails = [] }) => [...requirements, ...missingDetails]);
      expect(stored.map((_, index) => starts.findIndex((used) => used.some(({ start }) => start === index)))).toEqual(
        owners,
      );
    },
  );

  it("follows the effect counts of an unchanged suggestion", () => {
    expect(readRows([DRAW, MEMORY, JAMMING])).toEqual([[[0], [], [], [1], []], [[2], []], [[]], [[]], [[]]]);
  });

  it("puts a built effect next to the sentence it was written for", () => {
    const built: CardEffect = { trigger: "Main", description: "Dance", actions: [] };
    expect(readRows([DRAW, MEMORY, JAMMING, built])[0]).toEqual([[0], [], [3], [1], []]);
  });

  it("keeps the actions on repeated sentences separate", () => {
    const sentence = "Everyone sings.";
    const repeated = createClause({ text: sentence, match: CustomClauseMatch.NONE.value, effectCount: 0 });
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
    const repeated = createClause({ text: "Smile.", match: CustomClauseMatch.NONE.value, effectCount: 0 });
    const script: CompiledCard = {
      coverage: "full",
      residual: [],
      effects: [],
      printedOnlyClauses: [{ section: CustomTextSection.EFFECT.value, text: repeated.text, occurrence: 1 }],
    };
    const input = {
      script: null,
      isComplete: false,
      clauses: [repeated, repeated, createClause({ ...repeated, section: CustomTextSection.INHERITED.value })],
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
      clauses: [
        createClause({ text: "Draw" }),
        createClause({ text: "[Main] Draw", section: CustomTextSection.OPTION.value }),
      ],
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
      clauses: [
        createClause({ text: "Draw" }),
        createClause({ text: "Memory", section: CustomTextSection.LINK.value }),
      ],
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

  it("puts a security effect next to the [Security] sentence of the main text", () => {
    const main: CardEffect = { ...DRAW, trigger: "Main" };
    const security: CardEffect = { ...MEMORY, trigger: "Security", isSecurity: true };
    const texts = ["Sing", "[Security] Gain 1 memory.", "[Main] Draw"];
    const mainText: CustomScriptSuggestion = {
      script: null,
      isComplete: false,
      clauses: texts.map((text) => createClause({ text, match: CustomClauseMatch.NONE.value, effectCount: 0 })),
    };
    const readSections = (input: CustomScriptSuggestion) =>
      getSentenceRows({
        suggestion: input,
        script: { coverage: "full", residual: [], effects: [main, security] },
      }).flatMap(({ section, rows, otherEffectIndexes }) => [
        ...rows.map(({ effectIndexes }) => [section, ...effectIndexes]),
        ...otherEffectIndexes.map((index) => ["other", index]),
      ]);
    expect(readSections(mainText)).toEqual([["effect", 0], ["effect", 1], ["effect"]]);
    const withSecurityText = createClause({
      text: "[Security] Dance",
      section: CustomTextSection.SECURITY.value,
      match: CustomClauseMatch.NONE.value,
      effectCount: 0,
    });
    expect(readSections({ ...mainText, clauses: [...mainText.clauses, withSecurityText] })).toEqual([
      ["effect", 0],
      ["effect"],
      ["effect"],
      ["security", 1],
    ]);
  });

  it("puts a face-up security effect in the main text and the check in the security text", () => {
    const check: CardEffect = { ...MEMORY, trigger: "Security", isSecurity: true };
    const faceUp: CardEffect = { ...DRAW, trigger: "AllTurns", isSecurity: true };
    const main: CardEffect = { ...DRAW, trigger: "Main" };
    const unread = { match: CustomClauseMatch.NONE.value, effectCount: 0 };
    const field: CustomScriptSuggestion = {
      script: null,
      isComplete: false,
      clauses: [
        createClause({ text: "[Main] Draw", ...unread }),
        createClause({ text: "[Security] [All Turns] Dance", ...unread }),
        createClause({ text: "[Security] Sing", section: CustomTextSection.SECURITY.value, ...unread }),
      ],
    };
    const script: CompiledCard = { coverage: "full", residual: [], effects: [check, faceUp, main] };
    expect(
      getSentenceRows({ suggestion: field, script }).flatMap(({ section, rows }) =>
        rows.map(({ effectIndexes }) => [section, ...effectIndexes]),
      ),
    ).toEqual([
      ["effect", 2],
      ["effect", 1],
      ["security", 0],
    ]);
  });

  it("lists effects that fit no sentence apart", () => {
    const effects = [DRAW, MEMORY, JAMMING, DRAW, DRAW, DRAW];
    expect(readRows(effects)[0]).toEqual([[0], [3], [4], [1], [5]]);
  });
});
