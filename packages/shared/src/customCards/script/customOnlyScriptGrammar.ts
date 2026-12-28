import type { ScriptGrammar } from "#shared/customCards/script/ScriptGrammar";

export const customOnlyScriptGrammar: ScriptGrammar = {
  builtInReferences: [],
  families: {
    CompiledCard: {
      variants: {
        "": { keys: { printedOnly: { array: { min: 1, max: 20, items: { text: "prose" } } } } },
      },
    },
    Action: {
      discriminator: "kind",
      variants: {
        ResolveByHand: { keys: { kind: { values: ["ResolveByHand"] } } },
      },
    },
  },
};
