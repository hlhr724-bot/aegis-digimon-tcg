import { RED_DECK } from "#api/engine/testDecks";

export function createCustomDeck(cardId: string) {
  return {
    mainDeck: [...Array.from({ length: 4 }, () => cardId), ...RED_DECK.mainDeck.slice(4)],
    eggDeck: [...RED_DECK.eggDeck],
  };
}
