import { useLayoutEffect } from "react";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import type { CustomSetDraft } from "@/customCards/builds/CustomSetDraft";
import { draftBuildNumber } from "@/customCards/builds/draftBuildNumber";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";

export function useDraftCustomBuild(draft: CustomSetDraft | undefined): CustomBuildReference | undefined {
  useCustomBuildVersion();
  const setId = draft?.setId;
  useLayoutEffect(() => {
    if (draft) {
      customBuildStore.registerDraft(draft);
    }
  }, [draft]);
  useLayoutEffect(() => {
    if (setId === undefined) {
      return undefined;
    }
    return () => customBuildStore.releaseDraft(setId);
  }, [setId]);
  return setId === undefined ? undefined : { setId, build: draftBuildNumber };
}
