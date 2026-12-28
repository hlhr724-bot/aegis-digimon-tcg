import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import type { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";

type Params = { script: ScriptDraft; text: string; origin: ScriptOrigin; isTyping?: boolean };

const PREVIOUS_TEXTS_MAX = 30;

export function changeScriptText({ script, text, origin, isTyping = false }: Params): ScriptDraft {
  const isEmpty = text.trim() === "";
  const validation = isEmpty ? undefined : validateCustomScriptText(text);
  const lastValidScript = validation?.isValid ? validation.script : script.lastValidScript;
  return {
    ...script,
    text: isEmpty ? "" : text,
    origin,
    validation,
    lastValidScript: isEmpty ? undefined : lastValidScript,
    isKeptManual: script.isKeptManual && isEmpty,
    previousTexts: isTyping ? script.previousTexts : [...script.previousTexts, script.text].slice(-PREVIOUS_TEXTS_MAX),
  };
}
