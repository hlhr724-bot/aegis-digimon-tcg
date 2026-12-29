import { allCards } from "@aegis/shared/cards/registry";
import type { CardDefinition } from "@aegis/shared/cards/types";
import { cardsWithOwnEngineRules } from "#api/customCards/suggestion/cardsWithOwnEngineRules";

type Catalog = { cards: readonly CardDefinition[]; names: ReadonlyMap<string, string> };

let cache: Catalog | undefined;

export function getSuggestionCatalog(): Catalog {
  if (!cache) {
    const cards: CardDefinition[] = [];
    const names = new Map<string, string>();
    for (const card of allCards()) {
      if (card.isToken || cardsWithOwnEngineRules.has(card.cardId)) {
        continue;
      }
      cards.push(card);
      for (const name of [card.nameEn, ...(card.forms ?? []), ...(card.attributes ?? []), ...(card.types ?? [])]) {
        names.set(name.toLowerCase(), name);
      }
    }
    cache = { cards, names };
  }
  return cache;
}
