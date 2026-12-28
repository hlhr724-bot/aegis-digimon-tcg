import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";

type TextSection = (typeof CustomTextSection)[keyof typeof CustomTextSection];

const { EFFECT, INHERITED, SECURITY, OPTION } = CustomTextSection;

export function listTextSections(facts: Pick<CustomCardFacts, "kind" | "optionName">): readonly TextSection[] {
  return isDualDraft(facts) ? [EFFECT, OPTION] : [EFFECT, INHERITED, SECURITY];
}
