import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { CustomQueueScope } from "@/customCards/play/CustomQueueScope";

export function getCustomQueueOption({ mode, queueScope, customBuild }: CustomMatchRequest): string | undefined {
  if (mode !== CustomPlayMode.QUEUE.value) {
    return undefined;
  }
  return queueScope === CustomQueueScope.SAME_BUILD.value ? formatCustomBuildReference(customBuild) : CUSTOM_QUEUE_ANY;
}
