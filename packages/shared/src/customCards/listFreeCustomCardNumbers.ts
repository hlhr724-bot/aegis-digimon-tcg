import { customCardLimits } from "#shared/customCards/customCardLimits";
import { countFreeCustomCardSlots } from "#shared/customCards/countFreeCustomCardSlots";

type Params = { cardNumbers: readonly number[]; retiredCardNumbers?: readonly number[] };

export function listFreeCustomCardNumbers({ cardNumbers, retiredCardNumbers = [] }: Params): number[] {
  const taken = new Set([...cardNumbers, ...retiredCardNumbers]);
  const limit = countFreeCustomCardSlots({ cardCount: cardNumbers.length, retiredCardNumbers });
  const last = Math.max(0, ...taken);
  const free: number[] = [];
  for (let i = 0; i < customCardLimits.cardNumberMax && free.length < limit; i++) {
    const number = ((last + i) % customCardLimits.cardNumberMax) + 1;
    if (!taken.has(number)) {
      free.push(number);
    }
  }
  return free;
}
