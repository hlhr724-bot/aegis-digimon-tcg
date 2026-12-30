import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardColor } from "@aegis/shared/schema/enums";

export function getCustomCardColors(cards: readonly { facts: Pick<CustomCardFacts, "colors"> }[]): CardColor[] {
  return Object.values(CardColor).filter((color) => cards.some(({ facts }) => facts.colors.includes(color)));
}
