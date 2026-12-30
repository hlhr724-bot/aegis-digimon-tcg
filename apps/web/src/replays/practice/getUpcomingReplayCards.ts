import type { MatchReplay, ReplayFrame, Seat } from "@aegis/shared";
import { getReplayCardTimeline } from "@/replays/practice/getReplayCardTimeline";
import { getReplayFrameCards } from "@/replays/practice/getReplayFrameCards";
import type { ReplayFramePlayer } from "@/replays/practice/ReplayFramePlayer";

type Params = { replay: MatchReplay; index: number; seat: Seat };

type DeckReveal = { offset: number; cards: string[] };

export type UpcomingReplayCard = { card: string; artId: string };

export type UpcomingReplayCards = Record<"hand" | "deck" | "eggDeck" | "security", UpcomingReplayCard[]>;

function restoreRevealOrder(deck: UpcomingReplayCard[], { offset, cards }: DeckReveal): void {
  const moved = deck.slice(offset, offset + cards.length);
  const revealed = cards.flatMap((card) => {
    const position = moved.findIndex((candidate) => candidate.card === card);
    return position === -1 ? [] : moved.splice(position, 1);
  });
  if (revealed.length === cards.length) deck.splice(offset, cards.length, ...revealed);
}

export function getUpcomingReplayCards({ replay, index, seat }: Params): UpcomingReplayCards {
  const { identities, appearances } = getReplayCardTimeline(replay);
  const upcoming: UpcomingReplayCards = { hand: [], deck: [], eggDeck: [], security: [] };
  const located = new Set(getReplayFrameCards(replay.frames[index]!).map(({ instanceId }) => instanceId));
  const checkedCards: string[] = [];
  const deckReveals: DeckReveal[] = [];

  const noteDeckReveals = ({ events }: ReplayFrame) => {
    const cards = events.flatMap((event) => (event.kind === "cardRevealed" && event.seat === seat ? event.cardId : []));
    if (cards.length > 0) deckReveals.push({ offset: upcoming.deck.length, cards });
  };

  const locate = (instanceId: string, zone: string, zoneSeat: Seat | undefined) => {
    if (located.has(instanceId)) return;
    located.add(instanceId);
    const { card = "", artId = "", seat: owner = zoneSeat } = identities.get(instanceId) ?? {};
    if (owner !== seat) return;
    const checked = checkedCards.indexOf(card);
    if (checked !== -1) checkedCards.splice(checked, 1);
    const origin = checked === -1 ? zone : "security";
    if (Object.hasOwn(upcoming, origin)) {
      upcoming[origin as keyof UpcomingReplayCards].push({ card, artId });
    }
  };

  noteDeckReveals(replay.frames[index]!);
  for (let position = index + 1; position < replay.frames.length; position++) {
    const frame = replay.frames[position]!;
    noteDeckReveals(frame);
    for (const event of frame.events) {
      if (event.kind === "phaseChanged") checkedCards.length = 0;
      if (event.kind === "securityRevealed" && event.seat === seat) checkedCards.push(event.revealedCardId);
    }
    const moves = frame.events.filter((event) => event.kind === "cardsMoved");
    const announced = new Set(moves.flatMap(({ instanceIds }) => instanceIds));
    const hand = (frame.state.players[seat] as ReplayFramePlayer | undefined)?.hand ?? [];
    const drawn = new Set(Array.from(hand, ({ instanceId }) => instanceId));
    for (const instanceId of appearances[position]!) {
      if (!announced.has(instanceId)) locate(instanceId, drawn.has(instanceId) ? "deck" : "", seat);
    }
    for (const { instanceIds, from, fromSeat, seat: moveSeat } of moves) {
      for (const instanceId of instanceIds) locate(instanceId, from, fromSeat ?? moveSeat);
    }
  }
  for (const reveal of deckReveals) restoreRevealOrder(upcoming.deck, reveal);
  return upcoming;
}
