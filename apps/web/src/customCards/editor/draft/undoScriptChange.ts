import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";

export function undoScriptChange(script: ScriptDraft): ScriptDraft {
  const text = script.previousTexts.at(-1);
  if (text === undefined) {
    return script;
  }
  return {
    ...changeScriptText({ script, text, origin: ScriptOrigin.AUTHOR.value }),
    isKeptManual: false,
    previousTexts: script.previousTexts.slice(0, -1),
  };
}
