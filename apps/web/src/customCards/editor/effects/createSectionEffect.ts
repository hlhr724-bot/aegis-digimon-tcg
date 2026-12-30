import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isFaceUpSecuritySentence } from "@aegis/shared/customCards/isFaceUpSecuritySentence";
import { customScriptLimits } from "@aegis/shared/customCards/script/customScriptLimits";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";

type Params = {
  section: CustomTextSection;
  trigger: EffectTrigger | null;
  sentence?: string;
  customKeyword?: string;
};

export function createSectionEffect({ section, trigger, sentence, customKeyword }: Params): CardEffect {
  const isStorable = sentence !== undefined && sentence.length <= customScriptLimits.proseMaxLength;
  const isSecurity =
    section === CustomTextSection.SECURITY.value ||
    trigger === "Security" ||
    (section === CustomTextSection.EFFECT.value && isFaceUpSecuritySentence(sentence ?? ""));
  const keywords = customKeyword
    ? { customKeywords: [customKeyword] }
    : { keywords: [{ keyword: "Blocker" as const }] };
  return {
    trigger: trigger ?? "Static",
    ...(isStorable && { description: sentence }),
    ...(section === CustomTextSection.INHERITED.value && { isInherited: true }),
    ...(isSecurity && { isSecurity: true }),
    ...(section === CustomTextSection.LINK.value && { isLinked: true }),
    ...(trigger === null && keywords),
    actions: [],
  };
}
