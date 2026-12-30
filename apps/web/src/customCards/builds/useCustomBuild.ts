import { useCallback, useEffect, useMemo } from "react";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";

type UsedCustomBuild = {
  status: CustomBuildStatus;
  payload: CustomBuildPayload | undefined;
  retry: () => void;
};

export function useCustomBuild(customBuild: CustomBuildReference | undefined): UsedCustomBuild {
  useCustomBuildVersion();
  const setId = customBuild?.setId;
  const build = customBuild?.build;
  const reference = useMemo(
    () => (setId === undefined || build === undefined ? undefined : { setId, build }),
    [setId, build],
  );
  const load = useCallback(() => {
    if (reference) {
      void customBuildStore.load(reference);
    }
  }, [reference]);
  useEffect(load, [load]);
  const entry = reference && customBuildStore.get(reference);
  return { status: entry?.status ?? CustomBuildStatus.LOADING.value, payload: entry?.payload, retry: load };
}
