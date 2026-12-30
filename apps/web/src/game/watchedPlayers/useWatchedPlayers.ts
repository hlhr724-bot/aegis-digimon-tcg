import { useContext } from "react";
import type { Side } from "@/game/side";
import { WatchedPlayersContext } from "@/game/watchedPlayers/WatchedPlayersContext";

export function useWatchedPlayers(): Readonly<Record<Side, string>> | undefined {
  return useContext(WatchedPlayersContext);
}
