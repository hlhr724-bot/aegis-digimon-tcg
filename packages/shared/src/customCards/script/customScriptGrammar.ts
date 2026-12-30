import { customOnlyScriptGrammar } from "#shared/customCards/script/customOnlyScriptGrammar";
import { mergeScriptGrammars } from "#shared/customCards/script/mergeScriptGrammars";
import { officialScriptGrammar } from "#shared/customCards/script/officialScriptGrammar";

export const customScriptGrammar = mergeScriptGrammars({
  base: officialScriptGrammar,
  extra: customOnlyScriptGrammar,
});
