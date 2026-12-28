import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { TranslationKey } from "@/i18n/translationTypes";

const SECTION_KEYS: Record<CustomTextSection, TranslationKey> = {
  effect: "customCards.editor.text.effect",
  inherited: "customCards.editor.text.inherited",
  security: "customCards.editor.text.security",
  option: "customCards.editor.text.option",
  link: "library.linkEffect",
};

export function getTextSectionKey(section: CustomTextSection): TranslationKey {
  return SECTION_KEYS[section];
}
