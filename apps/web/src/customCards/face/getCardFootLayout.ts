import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CardKind } from "@aegis/shared/schema/enums";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { getCustomCardTemplateShape } from "@/customCards/face/getCustomCardTemplateShape";

const { INHERITED, SECURITY, OPTION, LINK } = CustomTextSection;
const ACE_WINDOW = { x: 283, y: 3850, width: 231, height: 226 };

function getSection(facts: CustomCardFacts) {
  if (facts.optionName !== undefined) {
    return OPTION;
  }
  if (facts.linkDp !== undefined) {
    return LINK;
  }
  if (facts.overflowMemory !== undefined || facts.inheritedEffectText?.trim()) {
    return INHERITED;
  }
  if (facts.securityEffectText?.trim()) {
    return SECURITY;
  }
  return facts.kind === CardKind.Option || facts.kind === CardKind.Tamer ? SECURITY : INHERITED;
}

export function getCardFootLayout(facts: CustomCardFacts) {
  const shape = getCustomCardTemplateShape(facts);
  const { footTop, footHeight } = customCardTemplateMetrics.shapes[shape];
  const section = footHeight ? getSection(facts) : undefined;
  if (section?.value !== INHERITED.value) {
    return { section };
  }
  const windowY = shape === CustomCardTemplateShape.DIGI_EGG.value ? 162 : 158;
  const inheritedBox =
    shape === CustomCardTemplateShape.ACE.value
      ? ACE_WINDOW
      : { x: customCardTemplateMetrics.bandLeft + 78, y: footTop + windowY, width: 337, height: 337 };
  return { section, inheritedBox };
}
