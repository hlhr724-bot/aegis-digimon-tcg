import type { MatchReplay, Seat } from "@aegis/shared";
import type { ReplayHiddenZone } from "@aegis/shared/replays/ReplayHiddenCards";
import { Zone } from "@aegis/shared/schema/enums";
import type { UpcomingReplayCard, UpcomingReplayCards } from "@/replays/practice/getUpcomingReplayCards";
import type { ReplayFramePlayer } from "@/replays/practice/ReplayFramePlayer";

type Params = { replay: MatchReplay; index: number; seat: Seat };

export function getReplayHiddenZones({ replay, index, seat }: Params): UpcomingReplayCards | undefined {
  const hidden = replay.hiddenCards?.[seat];
  if (!hidden) return undefined;
  const readZone = (zone: ReplayHiddenZone): UpcomingReplayCard[] => {
    const orders = hidden.changes.flatMap((change) => (change.frame <= index && change[zone] ? [change[zone]] : []));
    return (orders.at(-1) ?? []).map((position) => {
      const { cardId, artId } = hidden.cards[position]!;
      return { card: cardId, artId };
    });
  };
  const player = replay.frames[index]!.state.players[seat] as ReplayFramePlayer;
  const securityView = Array.from(player.securityView ?? []);
  return {
    hand: [],
    deck: readZone(Zone.Deck),
    eggDeck: readZone(Zone.EggDeck),
    security: readZone(Zone.Security).filter((_, position) => !securityView[position]?.faceUp),
  };
}
