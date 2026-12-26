const LEVEL_3 = 3;

type Params = { deckLevels: readonly number[]; handLevels: readonly number[] };

function sum(counts: readonly number[]): number {
  return counts.reduce((total, count) => total + count, 0);
}

export function getCurveDistance({ deckLevels, handLevels }: Params): number {
  const deckSize = sum(deckLevels);
  const handSize = sum(handLevels);
  const largestCurveDistance = 2 * handSize;
  const missesLevel3 = (deckLevels[LEVEL_3] ?? 0) > 0 && handLevels[LEVEL_3] === 0;
  return handLevels.reduce(
    (distance, count, level) => distance + Math.abs(count - (deckLevels[level]! * handSize) / deckSize),
    missesLevel3 ? largestCurveDistance : 0,
  );
}
