import type { CustomCardIdentity } from "#shared/customCards/CustomCardIdentity";
import { formatCustomCardNumber } from "#shared/customCards/formatCustomCardNumber";

type Params = Pick<CustomCardIdentity, "setCode" | "cardNumber">;

export function formatCustomCardDisplayId({ setCode, cardNumber }: Params): string {
  return `${setCode}-${formatCustomCardNumber(cardNumber)}`;
}
