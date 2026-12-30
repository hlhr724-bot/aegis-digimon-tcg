import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isFaceUpSecurityEffect } from "@aegis/shared/customCards/isFaceUpSecurityEffect";
import { isOptionSideEffect } from "@aegis/shared/customCards/isOptionSideEffect";
import type { CardEffect } from "@aegis/shared/effects/ir/card";

type Params = {
  effect: CardEffect;
  isDual: boolean;
  isSecurityInMainText?: boolean;
  isFaceUpInSecurityText?: boolean;
};

export function getEffectSection({
  effect,
  isDual,
  isSecurityInMainText = false,
  isFaceUpInSecurityText = false,
}: Params): CustomTextSection {
  if (effect.isInherited) {
    return CustomTextSection.INHERITED.value;
  }
  if (effect.isLinked) {
    return CustomTextSection.LINK.value;
  }
  if (isFaceUpSecurityEffect(effect)) {
    return (isFaceUpInSecurityText ? CustomTextSection.SECURITY : CustomTextSection.EFFECT).value;
  }
  if (effect.trigger === "Security") {
    return (isSecurityInMainText ? CustomTextSection.EFFECT : CustomTextSection.SECURITY).value;
  }
  return (isDual && isOptionSideEffect(effect) ? CustomTextSection.OPTION : CustomTextSection.EFFECT).value;
}
