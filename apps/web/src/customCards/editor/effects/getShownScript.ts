import type { CustomScriptSuggestion } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";

type Params = { script: ScriptDraft; suggestion?: CustomScriptSuggestion };

export function getShownScript({ script, suggestion }: Params): CompiledCard | undefined {
  if (script.text !== "") {
    return script.lastValidScript;
  }
  const partial = script.isKeptManual || !suggestion?.script ? undefined : validateCustomScriptText(suggestion.script);
  return partial?.isValid ? partial.script : undefined;
}
