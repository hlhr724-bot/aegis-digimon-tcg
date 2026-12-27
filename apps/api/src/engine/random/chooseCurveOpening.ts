import { countCurveLevels } from "@aegis/shared/decks/openingHand/countCurveLevels";
import { getCurveDistance } from "@aegis/shared/decks/openingHand/getCurveDistance";
import { OPENING_HAND_CANDIDATES } from "@aegis/shared/rules/OPENING_HAND_CANDIDATES";

type Params<T> = {
  deck: readonly T[];
  handSize: number;
  getCardId: (card: T) => string;
  shuffle: (cards: T[]) => T[];
};

export function chooseCurveOpening<T>({ deck, handSize, getCardId, shuffle }: Params<T>): readonly T[] {
  if (handSize === 0 || deck.length <= handSize) {
    return deck;
  }

  const deckLevels = countCurveLevels(deck.map(getCardId));
  function getOpeningDistance(cards: readonly T[]): number {
    return getCurveDistance({ deckLevels, handLevels: countCurveLevels(cards.slice(0, handSize).map(getCardId)) });
  }

  let opening = deck;
  let openingDistance = getOpeningDistance(deck);
  for (let candidate = 1; candidate < OPENING_HAND_CANDIDATES; candidate += 1) {
    const alternative = shuffle([...deck]);
    const alternativeDistance = getOpeningDistance(alternative);
    if (alternativeDistance < openingDistance) {
      opening = alternative;
      openingDistance = alternativeDistance;
    }
  }
  return opening;
}
