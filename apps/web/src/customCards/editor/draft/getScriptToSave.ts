import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { getScriptStatus } from "@/customCards/editor/draft/getScriptStatus";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";

type Params = { facts: CustomCardFacts; script: ScriptDraft };

export function getScriptToSave({ facts, script }: Params): string | null {
  const status = getScriptStatus({ facts, script });
  return status === ScriptStatus.AUTOMATIC.value || status === ScriptStatus.INVALID.value ? script.text : null;
}
