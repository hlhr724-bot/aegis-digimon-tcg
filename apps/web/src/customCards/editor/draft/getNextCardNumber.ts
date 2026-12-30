import { listFreeCustomCardNumbers } from "@aegis/shared/customCards/listFreeCustomCardNumbers";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";

export function getNextCardNumber({
  cards,
  retiredCardNumbers,
}: Pick<OwnCustomSet, "cards" | "retiredCardNumbers">): number | undefined {
  const free = listFreeCustomCardNumbers({
    cardNumbers: cards.map(({ cardNumber }) => cardNumber),
    retiredCardNumbers,
  });
  return free[0];
}
