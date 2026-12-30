import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomCardFactsProblemCode } from "@aegis/shared/customCards/CustomCardFactsProblemCode";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

export function requireUniqueTokenNames(cards: readonly Pick<CustomCardFacts, "name" | "isToken">[]): void {
  const names = cards.filter(({ isToken }) => isToken).map(({ name }) => name);
  if (new Set(names).size < names.length) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_FACTS.value, [
      { path: ["name"], code: CustomCardFactsProblemCode.DUPLICATE.value },
    ]);
  }
}
