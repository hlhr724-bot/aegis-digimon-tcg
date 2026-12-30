import { CustomTextSection } from "#shared/customCards/CustomTextSection";
import type { ScriptGrammar } from "#shared/customCards/script/ScriptGrammar";

const customKeywordList = { array: { min: 1, max: 4, items: { text: "customKeyword" } } } as const;
const customTokenList = { array: { min: 1, max: 4, items: { text: "customToken" } } } as const;
const flag = { booleans: [true, false] };

export const customOnlyScriptGrammar: ScriptGrammar = {
  builtInReferences: [],
  families: {
    CompiledCard: {
      variants: {
        "": {
          keys: {
            printedOnly: { array: { min: 1, max: 20, items: { text: "prose" } } },
            printedOnlyClauses: { array: { min: 1, max: 20, items: { family: "PrintedOnlyClause" } } },
          },
        },
      },
    },
    CardEffect: { variants: { "": { keys: { customKeywords: customKeywordList } } } },
    Filter: {
      variants: { "": { keys: { customKeywords: customKeywordList, excludeCustomKeywords: customKeywordList } } },
    },
    Condition: {
      variants: {
        selfHasCustomKeyword: {
          keys: {
            kind: { values: ["selfHasCustomKeyword"] },
            customKeyword: { text: "customKeyword" },
            raw: { text: "prose" },
          },
          needs: [["customKeyword"]],
        },
      },
    },
    Action: {
      variants: {
        GainCustomKeyword: {
          keys: {
            kind: { values: ["GainCustomKeyword"] },
            customKeyword: { text: "customKeyword" },
            target: { family: "Target" },
            duration: { values: ["forTheTurn", "permanent", "untilOpponentTurnEnd", "untilYourTurnEnd"] },
            includeLaterEntrants: flag,
            condition: { family: "Condition" },
            cost: { family: "Cost" },
            optional: flag,
            abortOnDecline: flag,
            raw: { text: "prose" },
            effectTextPart: { text: "prose" },
          },
          needs: [["customKeyword", "duration", "target"]],
        },
        PlayCustomToken: {
          keys: {
            kind: { values: ["PlayCustomToken"] },
            customTokens: customTokenList,
            count: { number: { min: 1, max: 4 } },
            payCost: flag,
            placedAs: { values: ["opponentDigimon"] },
            suspended: flag,
            bindResultAs: { text: "binds" },
            scaling: { family: "Scaling" },
            condition: { family: "Condition" },
            cost: { family: "Cost" },
            optional: flag,
            abortOnDecline: flag,
            raw: { text: "prose" },
            effectTextPart: { text: "prose" },
          },
          needs: [["count", "customTokens", "payCost"]],
        },
      },
    },
    PrintedOnlyClause: {
      variants: {
        "": {
          keys: {
            section: { values: Object.values(CustomTextSection).map(({ value }) => value) },
            text: { text: "prose" },
            occurrence: { number: { min: 0, max: 999 } },
          },
          needs: [["section", "text", "occurrence"]],
        },
      },
    },
  },
};
