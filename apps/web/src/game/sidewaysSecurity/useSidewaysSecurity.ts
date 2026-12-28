import { useSyncExternalStore } from "react";
import { sidewaysSecurityPreference } from "@/game/sidewaysSecurity/sidewaysSecurityPreference";

export function useSidewaysSecurity(): boolean {
  return useSyncExternalStore(sidewaysSecurityPreference.subscribe, sidewaysSecurityPreference.isEnabled, () => false);
}
