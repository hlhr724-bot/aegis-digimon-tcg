import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import type { TranslationKey } from "@/i18n/translationTypes";

const OVERFLOW_KEYS: Record<CustomCardTextBlock, TranslationKey> = {
  name: "customCards.editor.overflow.name",
  traits: "customCards.editor.overflow.traits",
  effectText: "customCards.editor.overflow.effectText",
  inheritedEffectText: "customCards.editor.overflow.inheritedEffectText",
  securityEffectText: "customCards.editor.overflow.securityEffectText",
  optionName: "customCards.editor.overflow.optionName",
  optionEffectText: "customCards.editor.overflow.optionEffectText",
  linkEffectText: "customCards.editor.overflow.linkEffectText",
};

export function getCustomCardOverflowKey(block: CustomCardTextBlock): TranslationKey {
  return OVERFLOW_KEYS[block];
}
