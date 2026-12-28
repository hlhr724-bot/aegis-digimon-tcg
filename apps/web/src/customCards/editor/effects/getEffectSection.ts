import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { CardEffect } from "@aegis/shared/effects/ir/card";

export function getEffectSection({ trigger, isInherited, isSecurity }: CardEffect): CustomTextSection {
  if (isInherited) {
    return CustomTextSection.INHERITED.value;
  }
  return (isSecurity || trigger === "Security" ? CustomTextSection.SECURITY : CustomTextSection.EFFECT).value;
}
