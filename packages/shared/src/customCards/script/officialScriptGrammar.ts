import type { ScriptGrammar } from "#shared/customCards/script/ScriptGrammar";
import grammar from "./grammar.json" with { type: "json" };

export const officialScriptGrammar = grammar as unknown as ScriptGrammar;
