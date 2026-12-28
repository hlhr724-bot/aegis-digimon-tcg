import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";

export function getPrintedTextKey(facts: CustomCardFacts): string {
  return JSON.stringify(Object.values(CustomTextSection).map(({ textKey }) => facts[textKey]?.trim() ?? ""));
}
