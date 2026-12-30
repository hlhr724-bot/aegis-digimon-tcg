import { useCallback, useEffect, useMemo } from "react";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { parseCustomBuildReferences } from "@aegis/shared/customCards/parseCustomBuildReferences";
import type { CustomBuildEntry } from "@/customCards/builds/CustomBuildEntry";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { CustomBuildStatus } from "@/customCards/builds/CustomBuildStatus";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";

type UsedCustomBuilds = {
  status: CustomBuildStatus;
  builds: (CustomBuildReference & Pick<CustomBuildEntry, "payload">)[];
  retry: () => void;
};

function getCombinedStatus(statuses: readonly (CustomBuildStatus | undefined)[]): CustomBuildStatus {
  if (statuses.includes(CustomBuildStatus.FAILED.value)) {
    return CustomBuildStatus.FAILED.value;
  }
  return statuses.every((status) => status === CustomBuildStatus.READY.value)
    ? CustomBuildStatus.READY.value
    : CustomBuildStatus.LOADING.value;
}

export function useCustomBuilds(customBuilds: string | undefined): UsedCustomBuilds {
  useCustomBuildVersion();
  const references = useMemo(() => parseCustomBuildReferences(customBuilds), [customBuilds]);
  const load = useCallback(() => {
    for (const reference of references) {
      void customBuildStore.load(reference);
    }
  }, [references]);
  useEffect(load, [load]);
  const entries = references.map((reference) => customBuildStore.get(reference));
  return {
    status: getCombinedStatus(entries.map((entry) => entry?.status)),
    builds: references.map((reference, index) => ({ ...reference, payload: entries[index]?.payload })),
    retry: load,
  };
}
