type Params = { hand: readonly string[]; mainDeck: readonly string[] };

export function isOpeningHandInDeck({ hand, mainDeck }: Params): boolean {
  const available = [...mainDeck];
  return hand.every((cardId) => {
    const index = available.indexOf(cardId);
    if (index < 0) {
      return false;
    }
    available.splice(index, 1);
    return true;
  });
}
