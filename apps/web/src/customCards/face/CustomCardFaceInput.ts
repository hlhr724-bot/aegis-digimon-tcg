import type { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";

export type CustomCardFaceInput = {
  facts: CustomCardFacts;
  setName: string;
  setCode: string;
  cardNumber: number;
  artMode: CustomCardArtMode;
};
