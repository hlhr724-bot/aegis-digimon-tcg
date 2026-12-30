import { useSyncExternalStore } from "react";
import { customBuildVersion } from "@/customCards/builds/customBuildVersion";

export function useCustomBuildVersion(): number {
  return useSyncExternalStore(
    customBuildVersion.subscribe,
    customBuildVersion.getVersion,
    customBuildVersion.getVersion,
  );
}
