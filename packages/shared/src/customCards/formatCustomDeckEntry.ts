import type { CustomDeckEntry } from "#shared/customCards/CustomDeckContracts";
import { formatCustomCardNumber } from "#shared/customCards/formatCustomCardNumber";

export function formatCustomDeckEntry(cardNumber: number): CustomDeckEntry {
  return `#${formatCustomCardNumber(cardNumber)}`;
}
