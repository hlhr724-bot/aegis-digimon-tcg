import { binomialCoefficient } from "#shared/decks/goldfish/binomialCoefficient";
import { getOpeningCurves } from "#shared/decks/openingHand/getOpeningCurves";
import { OPENING_HAND_SIZE } from "#shared/rules/OPENING_HAND_SIZE";
import { SECURITY_STACK_SIZE } from "#shared/rules/SECURITY_STACK_SIZE";

type Params = {
  deckLevels: readonly number[];
  groups: readonly (readonly number[])[];
  draws: number;
  mulligan: boolean;
};

function sum(counts: readonly number[]): number {
  return counts.reduce((total, count) => total + count, 0);
}

export function goldfishHitProbability({ deckLevels, groups, draws, mulligan }: Params): number {
  const deckSize = sum(deckLevels);
  const grouped = deckLevels.map((_, level) => sum(groups.map((group) => group[level] ?? 0)));
  if (
    deckLevels.some((count) => !Number.isSafeInteger(count) || count < 0) ||
    deckSize < OPENING_HAND_SIZE + SECURITY_STACK_SIZE ||
    !Number.isSafeInteger(draws) ||
    draws < 0 ||
    groups.some(
      (group) =>
        group.length !== deckLevels.length ||
        group.some((copies) => !Number.isSafeInteger(copies) || copies < 0) ||
        sum(group) < 1,
    ) ||
    grouped.some((copies, level) => copies > deckLevels[level]!)
  ) {
    throw new Error("Invalid goldfish deck or draw count");
  }
  if (groups.length === 0) {
    return 1;
  }
  const openings = getOpeningCurves(deckLevels);
  const remaining = deckSize - OPENING_HAND_SIZE;
  const usableDraws = Math.min(draws, remaining - SECURITY_STACK_SIZE);

  function missOpening(excluded: readonly number[]): number {
    return sum(
      openings.map(({ handLevels, probability }) =>
        handLevels.reduce(
          (chance, held, level) =>
            (chance * binomialCoefficient(deckLevels[level]! - excluded[level]!, held)) /
            binomialCoefficient(deckLevels[level]!, held),
          probability,
        ),
      ),
    );
  }

  function missDraws(excluded: readonly number[]): number {
    return binomialCoefficient(remaining - sum(excluded), usableDraws) / binomialCoefficient(remaining, usableDraws);
  }

  function hitEveryGroup(missChance: (excluded: readonly number[]) => number): number {
    let probability = 0;
    for (let subset = 0; subset < 1 << groups.length; subset += 1) {
      const missing = groups.filter((_, index) => (subset & (1 << index)) !== 0);
      const excluded = deckLevels.map((_, level) => sum(missing.map((group) => group[level]!)));
      probability += (missing.length % 2 === 0 ? 1 : -1) * missChance(excluded);
    }
    return probability;
  }

  const dealt = hitEveryGroup((excluded) => missOpening(excluded) * missDraws(excluded));
  if (!mulligan) {
    return dealt;
  }
  return dealt + missOpening(grouped) * (dealt - hitEveryGroup(missDraws));
}
