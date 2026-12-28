import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import { parseCustomBuildReference } from "@aegis/shared/customCards/parseCustomBuildReference";

type Params = { customBuild?: unknown; customQueue?: unknown };

export function parseCustomQueue({ customBuild, customQueue = CUSTOM_QUEUE_ANY }: Params): string | undefined {
  if (customQueue === CUSTOM_QUEUE_ANY) {
    return CUSTOM_QUEUE_ANY;
  }
  const isOwnBuild = parseCustomBuildReference(customQueue) !== undefined && customQueue === customBuild;
  return isOwnBuild ? String(customQueue) : undefined;
}
