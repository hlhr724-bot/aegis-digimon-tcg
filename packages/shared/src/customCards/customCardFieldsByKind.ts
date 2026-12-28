import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import { CardKind } from "#shared/schema/enums";

type KindField = keyof Pick<CustomCardFacts, "level" | "playCost" | "dp" | "evoCosts" | "form" | "attributes">;

export const customCardFieldsByKind: Readonly<Record<CardKind, readonly KindField[]>> = {
  [CardKind.Digimon]: ["level", "playCost", "dp", "evoCosts", "form", "attributes"],
  [CardKind.DigiEgg]: ["level", "form", "attributes"],
  [CardKind.Tamer]: ["playCost"],
  [CardKind.Option]: ["playCost"],
};
