import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";

export function undoScriptChange(script: ScriptDraft): ScriptDraft {
  const previous = script.history.at(-1);
  if (!previous) {
    return script;
  }
  return {
    ...changeScriptText({ script, text: previous.text, origin: previous.origin }),
    reading: previous.reading,
    pausedEdits: previous.pausedEdits,
    beforeTextEdit: previous.beforeTextEdit,
    isKeptManual: false,
    history: script.history.slice(0, -1),
  };
}
