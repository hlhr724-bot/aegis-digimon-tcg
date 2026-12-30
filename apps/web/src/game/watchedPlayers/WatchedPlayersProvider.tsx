import { useMemo, type ReactNode } from "react";
import { Side } from "@/game/side";
import { WatchedPlayersContext } from "@/game/watchedPlayers/WatchedPlayersContext";

type Props = { spectating: boolean; viewerName: string; opponentName: string; children: ReactNode };

export function WatchedPlayersProvider({ spectating, viewerName, opponentName, children }: Props) {
  const players = useMemo(
    () => (spectating ? { [Side.Viewer]: viewerName, [Side.Opponent]: opponentName } : undefined),
    [spectating, viewerName, opponentName],
  );
  return <WatchedPlayersContext.Provider value={players}>{children}</WatchedPlayersContext.Provider>;
}
