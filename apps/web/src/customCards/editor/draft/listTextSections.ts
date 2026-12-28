import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { isLinkDraft } from "@/customCards/editor/draft/isLinkDraft";

type TextSection = (typeof CustomTextSection)[keyof typeof CustomTextSection];

const { EFFECT, INHERITED, SECURITY, OPTION, LINK } = CustomTextSection;

export function listTextSections(
  facts: Pick<CustomCardFacts, "kind" | "optionName" | "overflowMemory" | "linkDp">,
): readonly TextSection[] {
  if (isDualDraft(facts)) {
    return [EFFECT, OPTION];
  }
  if (isLinkDraft(facts)) {
    return [EFFECT, LINK];
  }
  return facts.overflowMemory === undefined ? [EFFECT, INHERITED, SECURITY] : [EFFECT, INHERITED];
}
