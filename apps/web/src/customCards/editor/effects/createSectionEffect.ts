import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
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
  const keywords = customKeyword
    ? { customKeywords: [customKeyword] }
    : { keywords: [{ keyword: "Blocker" as const }] };
  return {
    trigger: trigger ?? "Static",
    ...(isStorable && { description: sentence }),
    ...(section === CustomTextSection.INHERITED.value && { isInherited: true }),
    ...((section === CustomTextSection.SECURITY.value || trigger === "Security") && { isSecurity: true }),
    ...(section === CustomTextSection.LINK.value && { isLinked: true }),
    ...(trigger === null && keywords),
    actions: [],
  };
}
