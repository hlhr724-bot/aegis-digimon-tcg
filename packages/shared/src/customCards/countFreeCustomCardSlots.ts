import { customCardLimits } from "#shared/customCards/customCardLimits";

type Params = { cardNumbers: readonly number[]; retiredCardNumbers?: readonly number[] };

export function countFreeCustomCardSlots({ cardNumbers, retiredCardNumbers = [] }: Params): number {
  const highestNumber = Math.max(0, ...cardNumbers, ...retiredCardNumbers);
  return Math.max(
    0,
    Math.min(customCardLimits.cardsPerSet - cardNumbers.length, customCardLimits.cardNumberMax - highestNumber),
  );
}
