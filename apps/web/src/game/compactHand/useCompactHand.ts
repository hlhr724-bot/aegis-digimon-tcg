import { useSyncExternalStore } from "react";
import { compactHandPreference } from "@/game/compactHand/compactHandPreference";

export function useCompactHand(): boolean {
  return useSyncExternalStore(compactHandPreference.subscribe, compactHandPreference.isEnabled, () => true);
}
