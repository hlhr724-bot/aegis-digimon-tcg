import type { Seat } from "#shared/schema/enums";

export const REPLAY_POSITION_MAX_ZONE_CARDS = 80;

export const REPLAY_POSITION_MAX_PERMANENTS = 30;

export const REPLAY_POSITION_MAX_TURN = 1000;

export type ReplayPositionCard = string | { card: string; artId?: string; faceUp?: boolean };

export interface ReplayPositionPermanent {
  card: ReplayPositionCard;
  under: ReplayPositionCard[];
  linked: ReplayPositionCard[];
  suspended: boolean;
}

export interface ReplayPositionSeat {
  name: string;
  hand: ReplayPositionCard[];
  deck: ReplayPositionCard[];
  eggDeck: ReplayPositionCard[];
  security: ReplayPositionCard[];
  trash: ReplayPositionCard[];
  delayZone: ReplayPositionCard[];
  battleArea: ReplayPositionPermanent[];
  breeding: ReplayPositionPermanent | null;
}

export interface ReplayPosition {
  turnSeat: Seat;
  turnCount: number;
  firstPlayersFirstTurn: boolean;
  memory: number;
  seats: [ReplayPositionSeat, ReplayPositionSeat];
}
