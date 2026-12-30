import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { acquireCustomBuild } from "#api/engine/customCards/acquireCustomBuild";
import type { LoadedCustomBuild } from "#api/engine/customCards/CustomBuildAcquisition";

export function loadCustomPayload(payload: CustomBuildPayload): LoadedCustomBuild {
  const acquisition = acquireCustomBuild(payload);
  if (!acquisition.isLoaded) {
    throw new Error(`Custom build was refused: ${JSON.stringify(acquisition)}`);
  }
  return acquisition;
}
