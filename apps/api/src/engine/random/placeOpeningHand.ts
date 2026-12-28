type Params<T> = {
  deck: readonly T[];
  hand: readonly string[];
  getCardId: (card: T) => string;
};

export function placeOpeningHand<T>({ deck, hand, getCardId }: Params<T>): readonly T[] {
  const rest = [...deck];
  const opening = hand.map((cardId) => {
    const index = rest.findIndex((card) => getCardId(card) === cardId);
    if (index < 0) {
      throw new Error(`Opening hand card is not in the deck: ${cardId}`);
    }
    return rest.splice(index, 1)[0]!;
  });
  return [...opening, ...rest];
}
