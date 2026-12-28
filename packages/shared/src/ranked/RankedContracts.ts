import type { RankedDiscordStatus } from "#shared/ranked/RankedDiscordStatus";
import type { DeckFormat } from "#shared/deckFormat";
import type { MatchBestOf } from "#shared/matchFormat";
import type { RankedTier } from "#shared/ranked/RankedTier";
import type { RankedRegion } from "#shared/ranked/RankedRegion";
import type { RankedQueueStatus } from "#shared/ranked/RankedQueueStatus";
import type { RankedReportRuling, RankedReportStatus } from "#shared/ranked/RankedReportStatus";

export type RankedConfig = { enabled: boolean; formats: DeckFormat[]; bestOf: MatchBestOf[] };
export type RankedSeason = {
  id: number;
  startsAt: number;
  endsAt: number;
  finalized: boolean;
  formats: DeckFormat[];
  bestOf: MatchBestOf[];
};
export type RankedQueueView = {
  status: RankedQueueStatus;
  searchId?: string;
  queuedAt?: number;
  format?: DeckFormat;
  region?: RankedRegion;
  bestOf?: MatchBestOf;
  rating?: number;
  pairId?: string;
  roomId?: string;
  token?: string;
  slot?: string;
};
export type RankedStanding = {
  accountId: string;
  displayName: string;
  position: number | null;
  rating: number;
  peakRating: number | null;
  tier: RankedTier;
  region: RankedRegion | null;
  wins: number;
  losses: number;
  draws: number;
  games: number;
  winrate: number | null;
  provisional: boolean;
  bestOfRecords?: RankedBestOfRecord[];
};
export type RankedBestOfRecord = { bestOf: MatchBestOf; wins: number; losses: number; draws: number };
export type RankedLeaderboard = {
  season: RankedSeason;
  entries: RankedStanding[];
  mine: RankedStanding | null;
  page: number;
  total: number;
};
export type RankedReward = {
  seasonId: number;
  tier: RankedTier;
  equipped: boolean;
  grantedAt: number;
};
export type RankedRewards = {
  items: RankedReward[];
  discordEnabled: boolean;
  discordOptIn: boolean;
  discordStatus: RankedDiscordStatus | null;
  discordAttempts: number;
};
export type RankedMatchup = {
  archetype: string;
  opponentArchetype: string;
  games: number;
  players: number;
  wins: number;
  losses: number;
  draws: number;
  winrate: number | null;
};
export type RankedReportableGame = {
  pairId: string;
  seasonId: number;
  format: DeckFormat;
  opponentName: string;
  finishedAt: number;
  reportDeadline: number;
  gamesPlayed: number;
  remainingReports: number;
};
export type RankedGameReport = {
  id: string;
  pairId: string;
  seasonId: number;
  format: DeckFormat;
  opponentName: string;
  turn: number;
  description: string;
  status: RankedReportStatus;
  createdAt: number;
  resolvedAt: number | null;
  ratingChange: number | null;
};
export type RankedReportOverview = {
  seasonId: number;
  limit: number;
  used: number;
  reportable: RankedReportableGame[];
  reports: RankedGameReport[];
};
export type RankedAdminReport = {
  id: string;
  pairId: string;
  matchId: string;
  seasonId: number;
  format: DeckFormat;
  reporterName: string;
  opponentName: string;
  turn: number;
  game: number | null;
  description: string;
  createdAt: number;
  finishedAt: number;
  hasReplay: boolean;
};
export type RankedReportRulingNotification = {
  reportId: string;
  status: RankedReportRuling;
  seasonId: number;
  format: DeckFormat;
  opponentName: string;
  reporter: boolean;
  ratingChange: number | null;
};
