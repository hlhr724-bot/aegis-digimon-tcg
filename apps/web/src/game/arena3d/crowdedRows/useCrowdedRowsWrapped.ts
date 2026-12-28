import { useSyncExternalStore } from "react";
import { crowdedRowsPreference } from "@/game/arena3d/crowdedRows/crowdedRowsPreference";

export function useCrowdedRowsWrapped(): boolean {
  return useSyncExternalStore(crowdedRowsPreference.subscribe, crowdedRowsPreference.isWrapped, () => true);
}
