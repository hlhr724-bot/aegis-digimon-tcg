import { customCardLimits } from "#shared/customCards/customCardLimits";
import type { OwnCustomSetSummary } from "#shared/customCards/CustomSetContracts";

export function canAddCustomCard({
  cardCount,
  retiredCardNumbers = [],
}: Pick<OwnCustomSetSummary, "cardCount" | "retiredCardNumbers">): boolean {
  return (
    cardCount < customCardLimits.cardsPerSet && cardCount + retiredCardNumbers.length < customCardLimits.cardNumberMax
  );
}
