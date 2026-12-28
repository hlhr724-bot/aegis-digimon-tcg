import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isOptionSideEffect } from "@aegis/shared/customCards/isOptionSideEffect";
import type { CardEffect } from "@aegis/shared/effects/ir/card";

type Params = { effect: CardEffect; isDual: boolean };

export function getEffectSection({ effect, isDual }: Params): CustomTextSection {
  if (effect.isInherited) {
    return CustomTextSection.INHERITED.value;
  }
  if (effect.isLinked) {
    return CustomTextSection.LINK.value;
  }
  if (effect.isSecurity || effect.trigger === "Security") {
    return CustomTextSection.SECURITY.value;
  }
  return (isDual && isOptionSideEffect(effect) ? CustomTextSection.OPTION : CustomTextSection.EFFECT).value;
}
