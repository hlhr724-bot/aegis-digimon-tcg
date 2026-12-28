import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import { hasCustomCardEffectText } from "@aegis/shared/customCards/hasCustomCardEffectText";

export function isScriptedCustomCard({
  facts,
  script,
  scriptProblems,
}: Pick<CustomSetCard, "facts" | "script" | "scriptProblems">): boolean {
  return scriptProblems.length === 0 && (script !== null || !hasCustomCardEffectText(facts));
}
