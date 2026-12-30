import { customCardLimits } from "#shared/customCards/customCardLimits";
import { customScriptLimits } from "#shared/customCards/script/customScriptLimits";
import type { ScriptTextKind } from "#shared/customCards/script/ScriptGrammar";

const MAX_LENGTHS: Record<ScriptTextKind, number> = {
  prose: customScriptLimits.proseMaxLength,
  name: customScriptLimits.nameMaxLength,
  cardId: customScriptLimits.cardIdMaxLength,
  binds: customScriptLimits.referenceMaxLength,
  reads: customScriptLimits.referenceMaxLength,
  label: customScriptLimits.referenceMaxLength,
  customKeyword: customCardLimits.keywordNameMaxLength,
  customToken: customCardLimits.cardNameMaxLength,
};

export function getScriptTextMaxLength(kind: ScriptTextKind): number {
  return MAX_LENGTHS[kind];
}
