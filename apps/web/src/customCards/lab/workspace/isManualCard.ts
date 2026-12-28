import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import { isScriptedCustomCard } from "@aegis/shared/customCards/isScriptedCustomCard";

export function isManualCard(card: Pick<CustomSetCard, "facts" | "script" | "scriptProblems">): boolean {
  return !isScriptedCustomCard(card);
}
