import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";

const TALL_LEVEL_MIN = 6;

export function getCustomCardTemplateShape(facts: CustomCardFacts): CustomCardTemplateShape {
  switch (facts.kind) {
    case CardKind.DigiEgg:
      return CustomCardTemplateShape.DIGI_EGG.value;
    case CardKind.Tamer:
      return CustomCardTemplateShape.TAMER.value;
    case CardKind.Option:
      return CustomCardTemplateShape.OPTION.value;
    case CardKind.Digimon: {
      if (facts.optionName !== undefined) {
        return CustomCardTemplateShape.DUAL.value;
      }
      if (facts.overflowMemory !== undefined) {
        return CustomCardTemplateShape.ACE.value;
      }
      const hasFootText = Boolean(facts.inheritedEffectText?.trim() || facts.securityEffectText?.trim());
      const isTall = (facts.level ?? 0) >= TALL_LEVEL_MIN && !hasFootText;
      return isTall ? CustomCardTemplateShape.DIGIMON_TALL.value : CustomCardTemplateShape.DIGIMON.value;
    }
  }
}
