import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";

export interface OfficialFormat extends ClauseTemplate {
  key: string;
  section: CustomTextSection;
  text: string;
  cardIds: string[];
}
