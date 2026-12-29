import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";

export function getPrintedTextKey(facts: SuggestCustomScriptRequest): string {
  return JSON.stringify(Object.values(CustomTextSection).map(({ textKey }) => facts[textKey]?.trim() ?? ""));
}
