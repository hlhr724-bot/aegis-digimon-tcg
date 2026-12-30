import {
  REPLAY_POSITION_MAX_PERMANENTS,
  REPLAY_POSITION_MAX_TURN,
  REPLAY_POSITION_MAX_ZONE_CARDS,
  type ReplayPosition,
  type ReplayPositionCard,
  type ReplayPositionPermanent,
  type ReplayPositionSeat,
} from "#shared/replays/practice/ReplayPosition";

const MAX_CARD_ID_LENGTH = 24;
const MAX_NAME_LENGTH = 64;
const MAX_MEMORY = 10;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCardId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_CARD_ID_LENGTH;
}

function isCard(value: unknown): value is ReplayPositionCard {
  return (
    isCardId(value) ||
    (isRecord(value) &&
      isCardId(value.card) &&
      (value.artId === undefined || isCardId(value.artId)) &&
      (value.faceUp === undefined || typeof value.faceUp === "boolean"))
  );
}

function isCardList(value: unknown): value is ReplayPositionCard[] {
  return Array.isArray(value) && value.length <= REPLAY_POSITION_MAX_ZONE_CARDS && value.every(isCard);
}

function isPermanent(value: unknown): value is ReplayPositionPermanent {
  return (
    isRecord(value) &&
    isCard(value.card) &&
    isCardList(value.under) &&
    isCardList(value.linked) &&
    typeof value.suspended === "boolean"
  );
}

function isSeat(value: unknown): value is ReplayPositionSeat {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    value.name.length <= MAX_NAME_LENGTH &&
    isCardList(value.hand) &&
    isCardList(value.deck) &&
    isCardList(value.eggDeck) &&
    isCardList(value.security) &&
    isCardList(value.trash) &&
    isCardList(value.delayZone) &&
    Array.isArray(value.battleArea) &&
    value.battleArea.length <= REPLAY_POSITION_MAX_PERMANENTS &&
    value.battleArea.every(isPermanent) &&
    (value.breeding === null || isPermanent(value.breeding))
  );
}

export function isReplayPosition(value: unknown): value is ReplayPosition {
  return (
    isRecord(value) &&
    (value.turnSeat === 0 || value.turnSeat === 1) &&
    Number.isInteger(value.turnCount) &&
    (value.turnCount as number) >= 0 &&
    (value.turnCount as number) <= REPLAY_POSITION_MAX_TURN &&
    typeof value.firstPlayersFirstTurn === "boolean" &&
    Number.isInteger(value.memory) &&
    Math.abs(value.memory as number) <= MAX_MEMORY &&
    Array.isArray(value.seats) &&
    value.seats.length === 2 &&
    value.seats.every(isSeat)
  );
}
