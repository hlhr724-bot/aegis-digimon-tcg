import { getCardDefinition } from "@aegis/shared/cards/registry";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomDeckContents, CustomDeckEntry } from "@aegis/shared/customCards/CustomDeckContracts";
import { parseCustomDeckEntry } from "@aegis/shared/customCards/parseCustomDeckEntry";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { parseCustomText } from "#api/customCards/parseCustomText";

const mainDeckEntriesMax = 100;
const eggDeckEntriesMax = 20;

export function parseCustomDeckContents({ name, mainDeck, eggDeck }: Record<string, unknown>): CustomDeckContents {
  return {
    name: parseCustomText({ value: name, maxLength: customCardLimits.deckNameMaxLength, isRequired: true }),
    mainDeck: parseEntries({ value: mainDeck, maxEntries: mainDeckEntriesMax }),
    eggDeck: parseEntries({ value: eggDeck, maxEntries: eggDeckEntriesMax }),
  };
}

function parseEntries({ value, maxEntries }: { value: unknown; maxEntries: number }): CustomDeckEntry[] {
  if (!Array.isArray(value) || value.length > maxEntries || !value.every(isDeckEntry)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return value;
}

function isDeckEntry(value: unknown): value is CustomDeckEntry {
  const entry = parseCustomDeckEntry(value);
  if (entry === undefined || "cardNumber" in entry) {
    return entry !== undefined;
  }
  const card = getCardDefinition(entry.officialCardId);
  return card !== undefined && !card.isToken;
}
