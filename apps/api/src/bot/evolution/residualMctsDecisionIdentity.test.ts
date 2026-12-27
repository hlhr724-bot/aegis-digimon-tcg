import { describe, expect, it } from "vitest";
import { BLUE_DECK, RED_DECK } from "#api/engine/testDecks";
import { SEED_HEURISTIC } from "#api/bot/evolution/heuristic";
import { SEED_RESIDUAL } from "#api/bot/evolution/residualPolicy";
import { runMctsResidualMatch } from "#api/bot/evolution/runMctsResidualMatch";

const PINNED_SEARCHES = [
  [
    [2, 1, 0.648846],
    [3, 1, 0.534459],
    [0, 1, 0.515194],
    [1, 1, 0.480376],
    [4, 1, 0.456515],
    [5, 1, 0.437497],
    [6, 0, 0],
    [7, 0, 0],
    [8, 0, 0],
    [9, 0, 0],
    [10, 0, 0],
    [11, 0, 0],
  ],
  [
    [3, 1, 0.710711],
    [4, 1, 0.669219],
    [2, 1, 0.634356],
    [1, 1, 0.621255],
    [5, 1, 0.602624],
    [0, 1, 0.532239],
    [6, 0, 0],
    [7, 0, 0],
  ],
  [
    [5, 1, 0.779066],
    [4, 1, 0.775352],
    [0, 1, 0.663702],
    [2, 1, 0.59311],
    [1, 1, 0.591541],
    [3, 1, 0.561216],
    [6, 0, 0],
    [7, 0, 0],
    [8, 0, 0],
    [9, 0, 0],
  ],
];

async function playPinnedMatch() {
  const game = await runMctsResidualMatch({
    seed: 719,
    learnerSeat: 0,
    decks: [RED_DECK, BLUE_DECK],
    program: SEED_RESIDUAL,
    simulations: 6,
    searchSeed: 917,
    maxSearches: 3,
    rolloutTurns: 1,
    moveOrderingProgram: SEED_HEURISTIC,
  });
  return {
    valid: game.valid,
    decisions: game.decisions,
    winnerSeat: game.result.winnerSeat,
    searches: game.searches.map((search) =>
      search.root.map(({ action, visits, meanReward }) => [action, visits, Number(meanReward.toFixed(6))]),
    ),
  };
}

describe("residual MCTS decision identity", () => {
  it("keeps the pinned root statistics and chosen actions for a fixed seed and rollout count", async () => {
    const game = await playPinnedMatch();
    expect(game).toEqual({ valid: true, decisions: 38, winnerSeat: 0, searches: PINNED_SEARCHES });
  }, 180_000);
});
