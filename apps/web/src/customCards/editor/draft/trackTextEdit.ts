import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";
import type { PrintedText, ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";

type Params = { script: ScriptDraft; before: PrintedText; after: PrintedText };

export function trackTextEdit({ script, before, after }: Params): ScriptDraft {
  const earliest = script.beforeTextEdit ?? before;
  const isRestored = getPrintedTextKey(earliest) === getPrintedTextKey(after);
  return { ...script, beforeTextEdit: isRestored ? undefined : earliest };
}
