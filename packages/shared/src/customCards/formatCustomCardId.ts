import type { CustomCardReference } from "#shared/customCards/CustomCardReference";
import { formatCustomCardNumber } from "#shared/customCards/formatCustomCardNumber";
import { formatCustomCardSet } from "#shared/customCards/formatCustomCardSet";

export function formatCustomCardId({ setId, build, cardNumber }: CustomCardReference): string {
  return `${formatCustomCardSet({ setId, build })}-${formatCustomCardNumber(cardNumber)}`;
}
