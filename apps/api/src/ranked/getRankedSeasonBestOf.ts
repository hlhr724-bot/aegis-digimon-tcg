import type { MatchBestOf } from "@aegis/shared/matchFormat";

type Params = { seasonId: number };

const FIRST_BEST_OF_THREE_SEASON = 2;

export function getRankedSeasonBestOf({ seasonId }: Params): MatchBestOf[] {
  return seasonId >= FIRST_BEST_OF_THREE_SEASON ? [1, 3] : [1];
}
