import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";

type TextSection = (typeof CustomTextSection)[keyof typeof CustomTextSection];

const { EFFECT, INHERITED, SECURITY, OPTION } = CustomTextSection;

export function listTextSections(
  facts: Pick<CustomCardFacts, "kind" | "optionName" | "overflowMemory">,
): readonly TextSection[] {
  if (isDualDraft(facts)) {
    return [EFFECT, OPTION];
  }
  return facts.overflowMemory === undefined ? [EFFECT, INHERITED, SECURITY] : [EFFECT, INHERITED];
}
