import { useSyncExternalStore } from "react";
import { fieldOrderStore } from "@/game/fieldOrder/fieldOrderStore";

export function useFieldOrder(matchId: string): readonly string[] {
  return useSyncExternalStore(fieldOrderStore.subscribe, () => fieldOrderStore.getIds(matchId));
}
