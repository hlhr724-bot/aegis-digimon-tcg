import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { CopiedFactsChange, PrintedChange, ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import type { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";

type Params = {
  script: ScriptDraft;
  text: string;
  origin: ScriptOrigin;
  isTyping?: boolean;
  printedChanges?: readonly PrintedChange[];
  copiedFacts?: CopiedFactsChange;
};

const MAX_REVISIONS = 30;

export function changeScriptText({
  script,
  text,
  origin,
  printedChanges,
  copiedFacts,
  isTyping = false,
}: Params): ScriptDraft {
  const isEmpty = text.trim() === "";
  const validation = isEmpty ? undefined : validateCustomScriptText(text, script.rules);
  const lastValidScript = validation?.isValid ? validation.script : script.lastValidScript;
  const previous = {
    text: script.text,
    origin: script.origin,
    reading: script.reading,
    pausedEdits: script.pausedEdits,
    beforeTextEdit: printedChanges ? undefined : script.beforeTextEdit,
    printedChanges,
    copiedFacts,
  };
  return {
    ...script,
    beforeTextEdit: undefined,
    text: isEmpty ? "" : text,
    origin,
    validation,
    lastValidScript: isEmpty ? undefined : lastValidScript,
    isKeptManual: script.isKeptManual && isEmpty,
    history: isTyping ? script.history : [...script.history, previous].slice(-MAX_REVISIONS),
  };
}
