import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";

export function isTokenDraft({ kind, isToken }: Pick<CustomCardFacts, "kind" | "isToken">): boolean {
  return kind === CardKind.Digimon && isToken === true;
}
