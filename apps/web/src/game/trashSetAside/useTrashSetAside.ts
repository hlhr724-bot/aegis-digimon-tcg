import { useSyncExternalStore } from "react";
import { trashSetAsideStore } from "@/game/trashSetAside/trashSetAsideStore";

export function useTrashSetAside(matchId: string): readonly string[] {
  return useSyncExternalStore(trashSetAsideStore.subscribe, () => trashSetAsideStore.getInstanceIds(matchId));
}
