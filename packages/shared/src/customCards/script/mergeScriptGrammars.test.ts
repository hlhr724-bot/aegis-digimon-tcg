import { expect, it } from "vitest";
import { mergeScriptGrammars } from "#shared/customCards/script/mergeScriptGrammars";
import type { ScriptGrammar } from "#shared/customCards/script/ScriptGrammar";

const createGrammar = (variant: ScriptGrammar["families"][string]["variants"][string]): ScriptGrammar => ({
  builtInReferences: [],
  families: { Action: { variants: { Draw: variant } } },
});

it("adds values and needs to an official variant and keeps its other keys", () => {
  const merged = mergeScriptGrammars({
    base: createGrammar({
      keys: { side: { values: ["mine", "opponent"] }, optional: { booleans: [true] } },
      needs: [["side"]],
    }),
    extra: createGrammar({ keys: { side: { values: ["any", "mine"] } }, needs: [["optional"]] }),
  });
  expect(merged.families.Action?.variants.Draw).toEqual({
    keys: { side: { values: ["any", "mine", "opponent"] }, optional: { booleans: [true] } },
    needs: [["side"], ["optional"]],
  });
});
