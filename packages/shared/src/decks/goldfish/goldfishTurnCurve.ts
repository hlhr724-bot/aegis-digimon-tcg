import { drawsBeforeTurn } from "#shared/decks/goldfish/drawsBeforeTurn";
import { goldfishHitProbability } from "#shared/decks/goldfish/goldfishHitProbability";

type Params = {
  deckLevels: readonly number[];
  groups: readonly (readonly number[])[];
  goingFirst: boolean;
  mulligan: boolean;
  lastTurn: number;
};

export function goldfishTurnCurve({ deckLevels, groups, goingFirst, mulligan, lastTurn }: Params): number[] {
  return Array.from({ length: lastTurn + 1 }, (_, turn) =>
    goldfishHitProbability({ deckLevels, groups, draws: drawsBeforeTurn({ turn, goingFirst }), mulligan }),
  );
}
