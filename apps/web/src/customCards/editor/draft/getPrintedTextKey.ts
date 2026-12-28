import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";

export function getPrintedTextKey(facts: CustomCardFacts): string {
  const textKeys = Object.values(CustomTextSection).map(({ textKey }) => textKey);
  return JSON.stringify([...textKeys, "linkRequirementText" as const].map((textKey) => facts[textKey]?.trim() ?? ""));
}
