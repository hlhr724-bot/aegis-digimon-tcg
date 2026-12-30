import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { CustomDeckEntry } from "@aegis/shared/customCards/CustomDeckContracts";
import { formatCustomDeckEntry } from "@aegis/shared/customCards/formatCustomDeckEntry";

export function getDeckEntry(cardId: string): CustomDeckEntry {
  const custom = getCardDefinition(cardId)?.custom;
  return custom ? formatCustomDeckEntry(custom.cardNumber) : cardId;
}
