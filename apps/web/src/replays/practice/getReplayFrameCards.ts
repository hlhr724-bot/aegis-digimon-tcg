import type { ReplayFrame } from "@aegis/shared";
import type { ReplayFrameCard, ReplayFramePlayer } from "@/replays/practice/ReplayFramePlayer";

function getPlayerCards(player: ReplayFramePlayer): ReplayFrameCard[] {
  const permanents = [...(player.battleArea ?? []), ...(player.breeding ? [player.breeding] : [])];
  return [
    ...(player.hand ?? []),
    ...(player.trash ?? []),
    ...(player.delayZone ?? []),
    ...(player.securityView ?? []),
    ...permanents.flatMap(({ topCard, stack, linked }) => [
      ...(topCard ? [topCard] : []),
      ...(stack ?? []),
      ...(linked ?? []),
    ]),
  ];
}

export function getReplayFrameCards({ state }: ReplayFrame): ReplayFrameCard[] {
  return (Array.from(state.players) as ReplayFramePlayer[]).flatMap(getPlayerCards);
}
