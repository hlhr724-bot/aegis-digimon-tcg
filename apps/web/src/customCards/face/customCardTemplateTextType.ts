import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import type { CustomCardTextType } from "@/customCards/face/fitCustomCardSections";

export const customCardTemplateTextType: CustomCardTextType = {
  family: customCardFaceFonts.text,
  weight: 700,
  sizeMax: 24,
  comfortableSizeMin: 20,
  sizeMin: 13,
  lineHeightShare: 1.26,
};
