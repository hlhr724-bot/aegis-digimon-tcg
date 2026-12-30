import { Phase, type MatchReplay, type Seat } from "@aegis/shared";
import type { ReplayDeck } from "@aegis/shared/replays/ReplayDeck";
import type {
  ReplayPosition,
  ReplayPositionCard,
  ReplayPositionPermanent,
  ReplayPositionSeat,
} from "@aegis/shared/replays/practice/ReplayPosition";
import { getReplayCardTimeline } from "@/replays/practice/getReplayCardTimeline";
import { getReplayHiddenZones } from "@/replays/practice/getReplayHiddenZones";
import { getUpcomingReplayCards } from "@/replays/practice/getUpcomingReplayCards";
import type { ReplayFrameCard, ReplayFramePermanent, ReplayFramePlayer } from "@/replays/practice/ReplayFramePlayer";

type Params = { replay: MatchReplay; index: number; seat: Seat; random?: () => number };
type SeatParams = { replay: MatchReplay; index: number; owner: Seat; deck: ReplayDeck; random: () => number };

type Printing = { card: string; artId: string; faceUp?: boolean };
type SeatPermanent = { top: Printing; under: Printing[]; linked: Printing[]; suspended: boolean };

function toPrinting({ cardId = "", artId = "" }: ReplayFrameCard): Printing {
  return { card: cardId, artId };
}

function toPrintings(cards: Iterable<ReplayFrameCard> | undefined): Printing[] {
  return Array.from(cards ?? [], toPrinting);
}

function getDeckPrintings(cards: readonly string[], arts: readonly string[] | undefined): Printing[] {
  return cards.map((card, position) => ({ card, artId: arts?.[position] ?? "" }));
}

function toCard({ card, artId, faceUp }: Printing): ReplayPositionCard {
  const isAlternateArt = artId !== "" && artId !== card;
  if (!isAlternateArt && faceUp === undefined) return card;
  return { card, ...(isAlternateArt ? { artId } : {}), ...(faceUp === undefined ? {} : { faceUp }) };
}

function shuffle<T>(cards: T[], random: () => number): T[] {
  for (let index = cards.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [cards[index], cards[swap]] = [cards[swap]!, cards[index]!];
  }
  return cards;
}

function takeOne(pool: Printing[], { card, artId }: Printing): boolean {
  const exact = pool.findIndex((candidate) => candidate.card === card && candidate.artId === artId);
  const found = exact === -1 ? pool.findIndex((candidate) => candidate.card === card) : exact;
  if (found !== -1) pool.splice(found, 1);
  return found !== -1;
}

function reserveKnown(pool: Printing[], cards: readonly Printing[]): (Printing | undefined)[] {
  return cards.map((card) => (takeOne(pool, card) ? card : undefined));
}

function fillZone(pool: Printing[], known: readonly (Printing | undefined)[], size: number): Printing[] {
  return Array.from({ length: size }, (_, position) => known[position] ?? pool.shift()).filter(
    (card) => card !== undefined,
  );
}

function fillDeck(pool: Printing[], known: readonly (Printing | undefined)[]): ReplayPositionCard[] {
  return fillZone(pool, known, Math.max(known.length, known.filter(Boolean).length + pool.length)).map(toCard);
}

function buildSeat({ replay, index, owner, deck, random }: SeatParams): ReplayPositionSeat | undefined {
  const player = replay.frames[index]!.state.players[owner] as ReplayFramePlayer;
  const { identities } = getReplayCardTimeline(replay);
  const upcoming =
    getReplayHiddenZones({ replay, index, seat: owner }) ?? getUpcomingReplayCards({ replay, index, seat: owner });

  const readUnder = (card: ReplayFrameCard): Printing => {
    if (card.cardId) return toPrinting(card);
    const known = identities.get(card.instanceId ?? "");
    return { card: known?.card ?? "", artId: known?.artId ?? "", faceUp: false };
  };
  const readPermanent = ({ topCard, stack, linked, isSuspended }: ReplayFramePermanent): SeatPermanent => ({
    top: toPrinting(topCard ?? {}),
    under: Array.from(stack ?? [], readUnder),
    linked: toPrintings(linked),
    suspended: isSuspended === true,
  });

  const battleArea = Array.from(player.battleArea ?? [], readPermanent);
  const breeding = player.breeding ? readPermanent(player.breeding) : null;
  const permanents = [...battleArea, ...(breeding ? [breeding] : [])];
  const hand = toPrintings(player.hand);
  const handVisible = hand.length === (player.handCount ?? hand.length) && hand.every(({ card }) => card);
  const trash = toPrintings(player.trash);
  const delayZone = toPrintings(player.delayZone);
  const securityView = Array.from(player.securityView ?? []);
  const faceUpSecurity = securityView.filter(({ faceUp }) => faceUp);
  const visible = [
    ...(handVisible ? hand : []),
    ...trash,
    ...delayZone,
    ...toPrintings(faceUpSecurity),
    ...permanents.flatMap(({ top, under, linked }) => [
      top,
      ...under.filter(({ card, faceUp }) => card || faceUp !== false),
      ...linked,
    ]),
  ];
  if (visible.some(({ card }) => !card)) return undefined;

  const mainPool = getDeckPrintings(deck.mainDeck, deck.mainDeckArts);
  const eggPool = getDeckPrintings(deck.eggDeck, deck.eggDeckArts);
  for (const card of visible) {
    if (!takeOne(eggPool, card)) takeOne(mainPool, card);
  }
  const handSize = handVisible ? 0 : (player.handCount ?? 0);
  const securitySize = (player.securityCount ?? 0) - faceUpSecurity.length;
  const knownHand = reserveKnown(mainPool, upcoming.hand.slice(0, handSize));
  const knownSecurity = reserveKnown(mainPool, upcoming.security.slice(0, securitySize));
  const knownDeck = reserveKnown(mainPool, upcoming.deck);
  const knownEggDeck = reserveKnown(eggPool, upcoming.eggDeck);
  shuffle(mainPool, random);
  shuffle(eggPool, random);

  const hiddenHand = fillZone(mainPool, knownHand, handSize);
  const security = fillZone(mainPool, knownSecurity, securitySize);
  securityView.forEach((card, position) => {
    if (card.faceUp) security.splice(position, 0, { ...toPrinting(card), faceUp: true });
  });
  const toPermanent = ({ top, under, linked, suspended }: SeatPermanent): ReplayPositionPermanent => ({
    card: toCard(top),
    under: under
      .flatMap((card) => (card.card ? [card] : mainPool.splice(0, 1).map((drawn) => ({ ...drawn, faceUp: false }))))
      .map(toCard),
    linked: linked.map(toCard),
    suspended,
  });
  return {
    name: replay.players[owner],
    hand: (handVisible ? hand : hiddenHand).map(toCard),
    security: security.map(toCard),
    trash: trash.map(toCard),
    delayZone: delayZone.map(toCard),
    battleArea: battleArea.map(toPermanent),
    breeding: breeding ? toPermanent(breeding) : null,
    deck: fillDeck(mainPool, knownDeck),
    eggDeck: fillDeck(eggPool, knownEggDeck),
  };
}

export function buildReplayPosition({ replay, index, seat, random = Math.random }: Params): ReplayPosition | undefined {
  const setupEnd = replay.frames.findIndex(({ state }, position) => position >= index && state.phase !== Phase.None);
  const start = Math.max(index, setupEnd);
  const state = replay.frames[start]?.state;
  if (!state || state.gameOver || Array.from(state.players).length !== 2) return undefined;
  const seats: Seat[] = [seat, (1 - seat) as Seat];
  const built = seats.map((owner) => {
    const deck = replay.decks?.[owner];
    return deck ? buildSeat({ replay, index: start, owner, deck, random }) : undefined;
  });
  if (!built[0] || !built[1]) return undefined;
  return {
    turnSeat: state.turnSeat === seat ? 0 : 1,
    turnCount: Math.max(0, state.turnCount - 1),
    firstPlayersFirstTurn: state.isFirstPlayersFirstTurn,
    memory: Math.max(-10, Math.min(10, state.memory)),
    seats: [built[0], built[1]],
  };
}
