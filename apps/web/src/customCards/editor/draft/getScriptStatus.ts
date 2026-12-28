import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { hasCustomCardEffectText } from "@aegis/shared/customCards/hasCustomCardEffectText";
import { hasCustomScriptForTexts } from "@aegis/shared/customCards/hasCustomScriptForTexts";
import { getConfirmationKey } from "@/customCards/editor/draft/getConfirmationKey";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";

type Params = { facts: CustomCardFacts; script: ScriptDraft };

export function getScriptStatus({ facts, script }: Params): ScriptStatus {
  if (!hasCustomCardEffectText(facts)) {
    return ScriptStatus.NO_TEXT.value;
  }
  if (script.validation === undefined) {
    return ScriptStatus.MANUAL.value;
  }
  if (!script.validation.isValid) {
    return ScriptStatus.INVALID.value;
  }
  const isConfirmed = script.confirmedKey === getConfirmationKey({ facts, scriptText: script.text });
  return isConfirmed && hasCustomScriptForTexts({ texts: facts, script: script.validation.script })
    ? ScriptStatus.AUTOMATIC.value
    : ScriptStatus.UNCONFIRMED.value;
}
