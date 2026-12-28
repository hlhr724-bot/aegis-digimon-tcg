import type { CustomScriptSuggestion } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";

type Params = { script: ScriptDraft; suggestion: CustomScriptSuggestion };

export function adoptSuggestion({ script, suggestion }: Params): ScriptDraft {
  const isAuthorWork = script.text !== "" && script.origin !== ScriptOrigin.SUGGESTION.value;
  const text = suggestion.isComplete ? (suggestion.script ?? "") : "";
  if (script.isKeptManual || isAuthorWork || text === script.text) {
    return script;
  }
  const { previousTexts } = script;
  return { ...changeScriptText({ script, text, origin: ScriptOrigin.SUGGESTION.value }), previousTexts };
}
