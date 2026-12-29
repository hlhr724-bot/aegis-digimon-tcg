import { allCards } from "@aegis/shared/cards/registry";
import { cardsWithOwnEngineRules } from "#api/customCards/suggestion/cardsWithOwnEngineRules";

let cache: ReadonlyMap<string, string> | undefined;

export function getOfficialNames(): ReadonlyMap<string, string> {
  if (!cache) {
    const names = new Map<string, string>();
    for (const card of allCards()) {
      if (card.isToken || cardsWithOwnEngineRules.has(card.cardId)) {
        continue;
      }
      for (const name of [card.nameEn, ...(card.forms ?? []), ...(card.attributes ?? []), ...(card.types ?? [])]) {
        names.set(name.toLowerCase(), name);
      }
    }
    cache = names;
  }
  return cache;
}
