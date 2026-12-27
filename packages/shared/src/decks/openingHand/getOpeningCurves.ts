import { binomialCoefficient } from "#shared/decks/goldfish/binomialCoefficient";
import { getCurveDistance } from "#shared/decks/openingHand/getCurveDistance";
import { OPENING_HAND_CANDIDATES } from "#shared/rules/OPENING_HAND_CANDIDATES";
import { OPENING_HAND_SIZE } from "#shared/rules/OPENING_HAND_SIZE";

type OpeningCurve = { handLevels: readonly number[]; probability: number };

function enumerateHands(deckLevels: readonly number[]): OpeningCurve[] {
  const deckSize = deckLevels.reduce((total, count) => total + count, 0);
  const hands: OpeningCurve[] = [];
  function visit(handLevels: readonly number[], probability: number, cardsLeft: number) {
    const available = deckLevels[handLevels.length];
    if (available === undefined) {
      if (cardsLeft === 0) {
        hands.push({ handLevels, probability });
      }
      return;
    }
    for (let count = 0; count <= Math.min(available, cardsLeft); count += 1) {
      visit([...handLevels, count], probability * binomialCoefficient(available, count), cardsLeft - count);
    }
  }
  visit([], 1 / binomialCoefficient(deckSize, OPENING_HAND_SIZE), OPENING_HAND_SIZE);
  return hands;
}

export function getOpeningCurves(deckLevels: readonly number[]): OpeningCurve[] {
  const hands = enumerateHands(deckLevels).map((hand) => ({
    ...hand,
    distance: getCurveDistance({ deckLevels, handLevels: hand.handLevels }),
  }));
  const chanceByDistance = new Map<number, number>();
  for (const { distance, probability } of hands) {
    chanceByDistance.set(distance, (chanceByDistance.get(distance) ?? 0) + probability);
  }
  const choiceWeights = new Map<number, number>();
  let furtherChance = 0;
  for (const [distance, chance] of [...chanceByDistance].sort(([left], [right]) => right - left)) {
    const closestChance =
      (furtherChance + chance) ** OPENING_HAND_CANDIDATES - furtherChance ** OPENING_HAND_CANDIDATES;
    choiceWeights.set(distance, closestChance / chance);
    furtherChance += chance;
  }
  return hands.map(({ handLevels, probability, distance }) => ({
    handLevels,
    probability: probability * choiceWeights.get(distance)!,
  }));
}
