import { customCardLimits } from "#shared/customCards/customCardLimits";

type Params = { cardCount: number; retiredCardNumbers?: readonly number[] };

export function countFreeCustomCardSlots({ cardCount, retiredCardNumbers = [] }: Params): number {
  const remainingNumbers = customCardLimits.cardNumberMax - retiredCardNumbers.length - cardCount;
  return Math.max(0, Math.min(customCardLimits.cardsPerSet - cardCount, remainingNumbers));
}
