import { artRegionOf } from "@aegis/shared/cards/artRegionOf";
import { getCardArts, resolveCardArt } from "@aegis/shared/cards/arts";
import type { DeckListing } from "@/game/decks";

const PARALLEL_ART_SUFFIX = /^_P[1-9]\d*(?:-[A-Z])?$/;

function isParallelArt(cardId: string, artId: string) {
  return PARALLEL_ART_SUFFIX.test(artId.slice(cardId.length));
}

export function convertDeckToParallelArts(deck: DeckListing) {
  let unavailable = 0;
  function convertCards(cards: readonly string[], arts: readonly string[] | undefined) {
    return cards.map((cardId, index) => {
      const current = resolveCardArt(cardId, arts?.[index]).artId;
      if (isParallelArt(cardId, current)) {
        return current;
      }
      const region = artRegionOf(current);
      const parallel = getCardArts(cardId).find(
        ({ artId }) => isParallelArt(cardId, artId) && artRegionOf(artId) === region,
      );
      if (!parallel) {
        unavailable += 1;
        return current;
      }
      return parallel.artId;
    });
  }
  const mainDeckArts = convertCards(deck.mainDeck, deck.mainDeckArts);
  const eggDeckArts = convertCards(deck.eggDeck, deck.eggDeckArts);
  return { deck: { ...deck, mainDeckArts, eggDeckArts }, unavailable };
}
