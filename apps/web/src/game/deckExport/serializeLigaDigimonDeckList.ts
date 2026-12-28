import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { DeckListing } from "@/game/decks";

export function serializeLigaDigimonDeckList(deck: Pick<DeckListing, "mainDeck" | "eggDeck">): string {
  const counts = new Map<string, number>();
  for (const cardId of [...deck.eggDeck].sort().concat([...deck.mainDeck].sort())) {
    counts.set(cardId, (counts.get(cardId) ?? 0) + 1);
  }
  return [...counts]
    .map(([cardId, count]) => `${count} ${getCardDefinition(cardId)?.nameEn ?? cardId} (${cardId})`)
    .join("\n");
}
