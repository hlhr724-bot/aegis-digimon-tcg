import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";

export function getNextCardNumber({
  cards,
  retiredCardNumbers = [],
}: Pick<OwnCustomSet, "cards" | "retiredCardNumbers">): number {
  const numbers = new Set([...retiredCardNumbers, ...cards.map(({ cardNumber }) => cardNumber)]);
  const next = Math.max(0, ...numbers) + 1;
  if (next <= customCardLimits.cardNumberMax) {
    return next;
  }
  let firstFree = 1;
  while (numbers.has(firstFree)) {
    firstFree += 1;
  }
  return firstFree;
}
