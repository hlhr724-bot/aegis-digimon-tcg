import { getCardDefinition } from "@aegis/shared/cards/registry";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";

export function getCardDisplayId(cardId: string): string {
  const custom = getCardDefinition(cardId)?.custom;
  return custom ? formatCustomCardDisplayId(custom) : cardId;
}
