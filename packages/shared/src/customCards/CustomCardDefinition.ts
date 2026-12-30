import type { CardDefinition } from "#shared/cards/types";
import type { CustomCardIdentity } from "#shared/customCards/CustomCardIdentity";

export interface CustomCardDefinition extends CardDefinition {
  custom: CustomCardIdentity;
}
