import { resolveCardArt } from "@aegis/shared/cards/arts";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { isReplayPosition } from "@aegis/shared/replays/practice/isReplayPosition";
import type {
  ReplayPositionCard,
  ReplayPositionPermanent,
  ReplayPositionSeat,
} from "@aegis/shared/replays/practice/ReplayPosition";
import type { CardSpec, PermanentSpec, SeatSpec } from "#api/engine/scenario/types";
import type { SoloBattle } from "#api/story/SoloBattle";

const PRACTICE_ID = "replay-practice";
const MAX_MEMORY_AT_TURN_START = 10;

function getCardId(card: ReplayPositionCard): string {
  return typeof card === "string" ? card : card.card;
}

function toCard(card: ReplayPositionCard): CardSpec {
  if (typeof card === "string") return card;
  return {
    card: card.card,
    ...(card.artId ? { artId: resolveCardArt(card.card, card.artId).artId } : {}),
    ...(card.faceUp === undefined ? {} : { faceUp: card.faceUp }),
  };
}

function seatCards(seat: ReplayPositionSeat): ReplayPositionCard[] {
  return [
    ...seat.hand,
    ...seat.deck,
    ...seat.eggDeck,
    ...seat.security,
    ...seat.trash,
    ...seat.delayZone,
    ...[...seat.battleArea, ...(seat.breeding ? [seat.breeding] : [])].flatMap((permanent) => [
      permanent.card,
      ...permanent.under,
      ...permanent.linked,
    ]),
  ];
}

function toPermanent(permanent: ReplayPositionPermanent): PermanentSpec {
  return {
    card: getCardId(permanent.card),
    top: toCard(permanent.card),
    suspended: permanent.suspended,
    under: permanent.under.map(toCard),
    linked: permanent.linked.map(toCard),
  };
}

function toSeat(seat: ReplayPositionSeat): SeatSpec {
  return {
    hand: seat.hand.map(toCard),
    deck: seat.deck.map(toCard),
    eggDeck: seat.eggDeck.map(toCard),
    security: seat.security.map(toCard),
    trash: seat.trash.map(toCard),
    delayZone: seat.delayZone.map(toCard),
    battleArea: seat.battleArea.map(toPermanent),
    ...(seat.breeding ? { breeding: toPermanent(seat.breeding) } : {}),
  };
}

export function buildReplayPracticeBattle(position: unknown): SoloBattle | undefined {
  if (!isReplayPosition(position)) return undefined;
  const [player, opponent] = position.seats;
  if (![player, opponent].flatMap(seatCards).every((card) => getCardDefinition(getCardId(card)) !== undefined))
    return undefined;
  return {
    id: PRACTICE_ID,
    deckName: player.name,
    opponentName: opponent.name,
    shuffleDecks: false,
    fixture: {
      name: PRACTICE_ID,
      memory: Math.min(MAX_MEMORY_AT_TURN_START, Math.max(0, position.memory)),
      turnSeat: position.turnSeat,
      turnCount: position.turnCount,
      isFirstPlayersFirstTurn: position.firstPlayersFirstTurn,
      presentation: { timed: false },
      board: { 0: toSeat(player), 1: toSeat(opponent) },
    },
  };
}
