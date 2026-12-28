import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import { CustomTextSection } from "#shared/customCards/CustomTextSection";

type Params = Pick<CustomCardFacts, (typeof CustomTextSection)[keyof typeof CustomTextSection]["textKey"]>;

export function hasCustomCardEffectText(facts: Params): boolean {
  return Object.values(CustomTextSection).some(({ textKey }) => (facts[textKey] ?? "").trim() !== "");
}
