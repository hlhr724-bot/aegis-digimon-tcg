import { CustomTextSection } from "#shared/customCards/CustomTextSection";
import type { ScriptGrammar } from "#shared/customCards/script/ScriptGrammar";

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
