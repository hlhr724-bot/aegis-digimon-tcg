import { useSyncExternalStore } from "react";
import { customBuildStore } from "@/customCards/builds/customBuildStore";

export function useCustomBuildVersion(): number {
  return useSyncExternalStore(customBuildStore.subscribe, customBuildStore.getVersion, customBuildStore.getVersion);
}
