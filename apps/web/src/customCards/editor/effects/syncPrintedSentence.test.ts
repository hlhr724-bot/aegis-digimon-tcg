import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type {
  CustomScriptSuggestion,
  SuggestedClause,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { formatCustomScript } from "@aegis/shared/customCards/script/formatCustomScript";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { CardEffect, CompiledCard } from "@aegis/shared/effects/ir/card";
import { assert, describe, expect, it } from "vitest";
import { createCardFacts } from "@/customCards/editor/draft/createCardFacts";
import { getSentenceRows } from "@/customCards/editor/effects/getSentenceRows";
import { syncPrintedSentence } from "@/customCards/editor/effects/syncPrintedSentence";

const one = "[On Play] Draw 1.";
const two = "[On Play] Draw 2.";

function draw(amount: number): CardEffect {
  return { trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount }] };
}

function setup(amounts: number[]) {
  const facts = {
    ...createCardFacts({ setColors: [] }),
    effectText: one,
    inheritedEffectText: amounts.map((amount) => (amount === 1 ? one : two)).join("\n"),
  };
  const previous: CompiledCard = {
    coverage: "full",
    residual: [],
    effects: [draw(1), ...amounts.map((amount) => ({ ...draw(amount), isInherited: true }))],
  };
  const main: SuggestedClause = {
    text: one,
    section: CustomTextSection.EFFECT.value,
    match: CustomClauseMatch.EXACT.value,
    effectCount: 1,
    cardIds: [],
    similar: [],
  };
  const suggestion: CustomScriptSuggestion = {
    isComplete: true,
    script: formatCustomScript(previous),
    clauses: [
      main,
      ...facts.inheritedEffectText
        .split("\n")
        .map((text): SuggestedClause => ({ ...main, section: CustomTextSection.INHERITED.value, text })),
    ],
  };
  const rows = getSentenceRows({ suggestion, script: previous }).find(
    ({ section }) => section === CustomTextSection.INHERITED.value,
  )!.rows;
  return { facts, previous, suggestion, textKey: "inheritedEffectText" as const, rows };
}

describe("updating a printed effect in place", () => {
  it.each([
    { amounts: [1, 1], index: 1, expected: [one, two] },
    { amounts: [1, 2], index: 0, expected: [two, two] },
  ])("keeps the two inherited effects separate when editing row $index", ({ amounts, index, expected }) => {
    const input = setup(amounts);
    const effects = [...input.previous.effects];
    effects[index + 1] = { ...draw(2), isInherited: true };
    const result = syncPrintedSentence({
      ...input,
      row: input.rows[index]!,
      previousClauses: input.rows.slice(0, index).map(({ clause }) => clause.text),
      edited: { ...input.previous, effects },
    });
    expect(result?.printedChange).toEqual({
      textKey: input.textKey,
      before: input.facts.inheritedEffectText,
      after: expected.join("\n"),
    });
    assert(result);
    const validation = validateCustomScriptText(result.text);
    assert(validation.isValid);
    const [main, inherited] = getSentenceRows({ suggestion: result.reading.suggestion, script: validation.script });
    expect(main?.rows[0]?.clause.text).toBe(one);
    expect(inherited?.rows.map(({ clause }) => clause.text)).toEqual(expected);
    expect(inherited?.rows.map(({ effectIndexes }) => effectIndexes)).toEqual([[1], [2]]);
  });

  it("updates only the cost of the selected digivolution requirement", () => {
    const first = "[Digivolve] [Mournmon]: Cost 3";
    const second = "[Digivolve] [Mistmon]: Cost 3";
    const { facts } = setup([1]);
    facts.effectText = first + "\n" + second;
    const previous: CompiledCard = {
      coverage: "full",
      residual: [],
      effects: [],
      digivolutionRequirement: ["Mournmon", "Mistmon"].map((name) => ({
        namesExact: [name],
        cost: 3,
        isAlternate: true,
      })),
    };
    const suggestion: CustomScriptSuggestion = {
      script: formatCustomScript(previous),
      isComplete: true,
      clauses: [first, second].map((text) => ({
        section: CustomTextSection.EFFECT.value,
        text,
        match: CustomClauseMatch.EXACT.value,
        effectCount: 0,
        requirementCounts: { digivolutionRequirement: 1 },
        cardIds: [],
        similar: [],
      })),
    };
    const row = getSentenceRows({ suggestion, script: previous })[0]!.rows[1]!;
    const edited = {
      ...previous,
      digivolutionRequirement: previous.digivolutionRequirement!.map((item, index) => ({
        ...item,
        cost: index === 1 ? 2 : 3,
      })),
    };
    const result = syncPrintedSentence({
      facts,
      textKey: "effectText",
      suggestion,
      row,
      rows: [row],
      previousClauses: [first],
      previous,
      edited,
    });
    expect(result?.printedChange?.after).toBe(first + "\n[Digivolve] [Mistmon]: Cost 2");
    expect(result?.reading.suggestion.clauses[1]?.text).toBe("[Digivolve] [Mistmon]: Cost 2");
  });

  it("keeps a granted digivolution cost in sync without changing the condition or target", () => {
    const { facts } = setup([1]);
    const text =
      "[Your Turn] While you have a Tamer with [Voyage] in its text, this Digimon may digivolve into a [Fleet] trait Digimon card in your hand for a digivolution cost of 3, ignoring digivolution requirements.";
    facts.effectText = text;
    const previous: CompiledCard = {
      coverage: "full",
      residual: [],
      effects: [],
      baseGrantedDigivolve: [
        {
          target: { traits: ["Fleet"] },
          cost: 3,
          ignoreRequirements: true,
          sourceZones: ["hand"],
          condition: { kind: "tamerHasText", text: "Voyage" },
        },
      ],
    };
    const suggestion: CustomScriptSuggestion = {
      script: formatCustomScript(previous),
      isComplete: true,
      clauses: [
        {
          section: CustomTextSection.EFFECT.value,
          text,
          match: CustomClauseMatch.EXACT.value,
          effectCount: 0,
          requirementCounts: { baseGrantedDigivolve: 1 },
          cardIds: [],
          similar: [],
        },
      ],
    };
    const row = getSentenceRows({ suggestion, script: previous })[0]!.rows[0]!;
    const edited = { ...previous, baseGrantedDigivolve: [{ ...previous.baseGrantedDigivolve![0]!, cost: 2 }] };
    const result = syncPrintedSentence({
      facts,
      textKey: "effectText",
      suggestion,
      row,
      rows: [row],
      previousClauses: [],
      previous,
      edited,
    });
    const expected = text.replace("cost of 3", "cost of 2");
    expect(result?.printedChange?.after).toBe(expected);
    expect(result?.reading.suggestion.script).toBe(formatCustomScript(edited));
  });

  it("keeps the original when the new version would exceed the printed text limit", () => {
    const input = setup([1]);
    input.facts.inheritedEffectText = one.padEnd(customCardLimits.cardTextMaxLength, "a");
    const edited = {
      ...input.previous,
      effects: [draw(1), { ...draw(1), isInherited: true, frequency: "OncePerTurn" as const }],
    };
    expect(syncPrintedSentence({ ...input, row: input.rows[0]!, previousClauses: [], edited })).toBeUndefined();
  });
});
