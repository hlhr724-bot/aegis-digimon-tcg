import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { checkCustomBuild } from "#api/engine/customCards/checkCustomBuild";
import type { CustomBuildAcquisition, LoadedCustomBuild } from "#api/engine/customCards/CustomBuildAcquisition";
import { CustomBuildRefusalReason } from "#api/engine/customCards/CustomBuildRefusalReason";
import { registerCustomCards } from "#api/engine/customCards/registerCustomCards";
import { unregisterCustomCards } from "#api/engine/customCards/unregisterCustomCards";
import { logError } from "#api/logger";

type LoadedBuild = { definitions: CustomCardDefinition[]; holders: number };
type HoldParams = { key: string; loaded: LoadedBuild };

const loadedBuilds = new Map<string, LoadedBuild>();

export function acquireCustomBuild(payload: CustomBuildPayload): CustomBuildAcquisition {
  const key = formatCustomBuildReference(payload);
  const existing = loadedBuilds.get(key);
  if (existing !== undefined) {
    return holdBuild({ key, loaded: existing });
  }
  const checked = checkCustomBuild(payload);
  if ("isLoaded" in checked) {
    return checked;
  }
  try {
    registerCustomCards(checked);
  } catch (error) {
    unregisterCustomCards(checked.definitions);
    logError(`[engine] custom build ${key} could not be registered:`, error);
    return { isLoaded: false, reason: CustomBuildRefusalReason.REGISTRATION_FAILED.value };
  }
  const loaded = { definitions: checked.definitions, holders: 0 };
  loadedBuilds.set(key, loaded);
  return holdBuild({ key, loaded });
}

function holdBuild({ key, loaded }: HoldParams): LoadedCustomBuild {
  loaded.holders += 1;
  let isHeld = true;
  return {
    isLoaded: true,
    release: () => {
      if (!isHeld) {
        return;
      }
      isHeld = false;
      loaded.holders -= 1;
      if (loaded.holders === 0) {
        loadedBuilds.delete(key);
        unregisterCustomCards(loaded.definitions);
      }
    },
  };
}
