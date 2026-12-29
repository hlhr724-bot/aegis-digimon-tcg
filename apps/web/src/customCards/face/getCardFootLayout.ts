import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CardKind } from "@aegis/shared/schema/enums";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { getCustomCardTemplateShape } from "@/customCards/face/getCustomCardTemplateShape";

const { INHERITED, SECURITY, OPTION, LINK } = CustomTextSection;
const ACE_WINDOW = { x: 283, y: 3850, width: 231, height: 226 };
const EGG_BOX = { height: 720, visibleShare: 0.7933 };
const SECURITY_VISIBLE_SHARE = { digimon: 0.6448, other: 0.776 };

function getSections(facts: CustomCardFacts) {
  if (facts.optionName !== undefined) {
    return [OPTION];
  }
  if (facts.linkDp !== undefined) {
    return [LINK];
  }
  if (facts.overflowMemory !== undefined) {
    return [INHERITED];
  }
  const filled = [INHERITED, SECURITY].filter(({ textKey }) => facts[textKey]?.trim());
  if (filled.length) {
    return filled;
  }
  return [facts.kind === CardKind.Option || facts.kind === CardKind.Tamer ? SECURITY : INHERITED];
}

export function getCardFootLayout(facts: CustomCardFacts) {
  const shape = getCustomCardTemplateShape(facts);
  const { footTop, footHeight } = customCardTemplateMetrics.shapes[shape];
  const sections = footHeight ? getSections(facts) : [];
  const isColumn = sections.length > 1;
  const securityShare =
    shape === CustomCardTemplateShape.DIGIMON.value ? SECURITY_VISIBLE_SHARE.digimon : SECURITY_VISIBLE_SHARE.other;
  const columnHeight = footHeight * securityShare;
  const inheritedHeight = isColumn ? columnHeight / EGG_BOX.visibleShare : footHeight;
  const emblemScale = isColumn ? inheritedHeight / EGG_BOX.height : 1;
  const windowY = isColumn || shape === CustomCardTemplateShape.DIGI_EGG.value ? 162 : 158;
  const window =
    shape === CustomCardTemplateShape.ACE.value
      ? ACE_WINDOW
      : {
          x: customCardTemplateMetrics.bandLeft + 78 * emblemScale,
          y: footTop + windowY * emblemScale,
          width: 337 * emblemScale,
          height: 337 * emblemScale,
        };
  const inheritedBox = sections.some(({ value }) => value === INHERITED.value) ? window : undefined;
  return { sections, inheritedBox, columnHeight, inheritedHeight, emblemScale };
}
