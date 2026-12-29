import { customCardLimits } from "#shared/customCards/customCardLimits";

export function countFreeCustomCardSlots(cardNumbers: readonly number[]): number {
  const highestNumber = Math.max(0, ...cardNumbers);
  return Math.max(
    0,
    Math.min(customCardLimits.cardsPerSet - cardNumbers.length, customCardLimits.cardNumberMax - highestNumber),
  );
}
