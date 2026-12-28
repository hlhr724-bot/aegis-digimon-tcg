import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";
import type { GameMode } from "@aegis/shared/manual/GameMode";
/**
 * Join payload sent to client.joinOrCreate(ROOM_TYPE, options). Mirrors
 * AegisJoinOptions declared on the server room (API-CONTRACT.md section 1). The
 * web package may not import @aegis/api, so the shape is restated here; both sides
 * must agree on it.
 */
export interface AegisJoinOptions {
  privateSealedGame?: import("@aegis/shared/sealed/private/PrivateSealedContracts").PrivateSealedGameTicket;
  rankedPairId?: string;
  rankedToken?: string;
  tournamentGameId?: string;
  tournamentGameToken?: string;
  gameMode?: GameMode;
  customBuild?: string;
  customQueue?: string;
  storyBattleId?: string;
  storyOwnDeck?: boolean;
  replayPractice?: ReplayPosition;
  controlsBothSeats?: boolean;
  storyGuestToken?: string;
  allowRollback?: boolean;
  requireApproval?: boolean;
  spectatorsSeeHands?: boolean;
  spectatorsCanChat?: boolean;
  turnOrder?: import("@aegis/shared/protocol/PrivateTurnOrder").PrivateTurnOrder;
  spectator?: boolean;
  displayName: string;
  avatarId?: string;
  deck: { mainDeck: string[]; eggDeck: string[]; mainDeckArts?: string[]; eggDeckArts?: string[] }; // arrays of card ids
  deckId?: string;
  deckName?: string;
  community?: import("@aegis/shared/decks/UsedDeck").UsedDeck["community"];
  /** Joins a private room by code, or reopens a finished one under its code. */
  roomCode?: string;
  matchTimer?: boolean;
  timerStartSeconds?: number;
  timerRefillSeconds?: number;
  /** Casual and private rooms play one game or a best-of-three; anything else plays one. */
  bestOf?: 1 | 3;
  /** A later game of a best-of-three: the seat token its series handed this player. */
  seriesToken?: string;
  ranked?: boolean;
  betaBattleMode?: boolean;
  unlimited?: boolean;
  format?: import("@aegis/shared").DeckFormat;
  botDeck?: AegisJoinOptions["deck"];
  botHandicap?: import("@aegis/shared/bot/BotHandicap").BotHandicap;
  openingHand?: readonly string[];
  authTicket?: string;
  /** How this client paces a chain of triggered effects; a bot opponent follows `sequential` pacing. */
  presentationPacing?: "current" | "sequential";
  clientRevision?: string;
  /** Dev-only: ask a bot room for a hand-laid board instead of the pre-game procedure. */
  devScenario?: "local-fixture";
}
