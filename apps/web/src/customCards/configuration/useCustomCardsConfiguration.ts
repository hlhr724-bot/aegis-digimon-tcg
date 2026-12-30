import { useEffect, useSyncExternalStore } from "react";
import type { CustomCardsConfiguration } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsConfigurationStore } from "@/customCards/configuration/customCardsConfigurationStore";

export function useCustomCardsConfiguration(): CustomCardsConfiguration | undefined {
  const configuration = useSyncExternalStore(
    customCardsConfigurationStore.subscribe,
    customCardsConfigurationStore.get,
    () => undefined,
  );
  useEffect(() => {
    void customCardsConfigurationStore.load();
  }, []);
  return configuration;
}
