import { getRankedTier } from "@aegis/shared/ranked/getRankedTier";
import type { MatchBestOf } from "@aegis/shared/matchFormat";
import type { RankedStanding } from "@aegis/shared/ranked/RankedContracts";
import type { RankedRegion } from "@aegis/shared/ranked/RankedRegion";

export type RankedStandingRow = {
  account_id: string;
  display_name: string;
  rating: number;
  peak_rating: number | null;
  region: RankedRegion | null;
  wins: number;
  losses: number;
  draws: number;
  bo3_wins: number;
  bo3_losses: number;
  bo3_draws: number;
  position: string | null;
};
type StandingParams = { row: RankedStandingRow; bestOf: MatchBestOf[] };

export function buildRankedStanding({ row, bestOf }: StandingParams): RankedStanding {
  const games = row.wins + row.losses + row.draws;
  const series = { bestOf: 3 as const, wins: row.bo3_wins, losses: row.bo3_losses, draws: row.bo3_draws };
  const single = {
    bestOf: 1 as const,
    wins: row.wins - series.wins,
    losses: row.losses - series.losses,
    draws: row.draws - series.draws,
  };
  return {
    accountId: row.account_id,
    displayName: row.display_name,
    position: row.position === null ? null : Number(row.position),
    rating: row.rating,
    peakRating: row.peak_rating,
    tier: getRankedTier(row.rating),
    region: row.region,
    wins: row.wins,
    losses: row.losses,
    draws: row.draws,
    games,
    winrate: games ? row.wins / games : null,
    provisional: games < 10,
    ...(bestOf.length > 1 ? { bestOfRecords: [single, series] } : {}),
  };
}
