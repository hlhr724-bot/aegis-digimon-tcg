import { isCustomCardNumber } from "#shared/customCards/isCustomCardNumber";

type ParsedEntry = { cardNumber: number } | { officialCardId: string };

export function parseCustomDeckEntry(entry: unknown): ParsedEntry | undefined {
  if (typeof entry !== "string") {
    return undefined;
  }
  if (/^#\d{3}$/.test(entry)) {
    const cardNumber = Number(entry.slice(1));
    return isCustomCardNumber(cardNumber) ? { cardNumber } : undefined;
  }
  return /^[A-Z]{1,4}\d{0,3}-\d{1,4}$/.test(entry) ? { officialCardId: entry } : undefined;
}
