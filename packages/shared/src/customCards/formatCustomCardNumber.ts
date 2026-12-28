import { isCustomCardNumber } from "#shared/customCards/isCustomCardNumber";

export function formatCustomCardNumber(cardNumber: number): string {
  if (!isCustomCardNumber(cardNumber)) {
    throw new Error(`Invalid custom card number: ${cardNumber}`);
  }
  return String(cardNumber).padStart(3, "0");
}
