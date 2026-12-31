import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";

export const SECTION_TRIGGERS: Partial<Record<CustomTextSection, EffectTrigger>> = {
  [CustomTextSection.SECURITY.value]: "Security",
  [CustomTextSection.OPTION.value]: "Main",
};
