import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";

type Params = Pick<CustomCardFacts, "effectText" | "inheritedEffectText" | "securityEffectText">;

export function hasCustomCardEffectText({ effectText, inheritedEffectText, securityEffectText }: Params): boolean {
  return [effectText, inheritedEffectText, securityEffectText].some((text) => text !== undefined && text.trim() !== "");
}
