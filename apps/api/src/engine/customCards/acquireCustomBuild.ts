import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { checkCustomBuild } from "#api/engine/customCards/checkCustomBuild";
import type { CustomBuildAcquisition, LoadedCustomBuild } from "#api/engine/customCards/CustomBuildAcquisition";
import { CustomBuildRefusalReason } from "#api/engine/customCards/CustomBuildRefusalReason";
import { loadedCustomBuilds, type LoadedBuild } from "#api/engine/customCards/loadedCustomBuilds";
import { registerCustomCards } from "#api/engine/customCards/registerCustomCards";
import { unregisterCustomCards } from "#api/engine/customCards/unregisterCustomCards";
import { logError } from "#api/logger";

type HoldParams = { key: string; loaded: LoadedBuild };

export function acquireCustomBuild(payload: CustomBuildPayload): CustomBuildAcquisition {
  const key = formatCustomBuildReference(payload);
  const existing = loadedCustomBuilds.get(key);
  if (existing !== undefined) {
    return holdBuild({ key, loaded: existing });
  }
  const checked = checkCustomBuild(payload);
  if ("isLoaded" in checked) {
    return checked;
  }
  const { definitions } = checked;
  const keywordTokens = [...checked.keywordScripts.keys()];
  try {
    registerCustomCards(checked);
  } catch (error) {
    unregisterCustomCards({ definitions, keywordTokens });
    logError(`[engine] custom build ${key} could not be registered:`, error);
    return { isLoaded: false, reason: CustomBuildRefusalReason.REGISTRATION_FAILED.value };
  }
  const loaded = { definitions, keywordTokens, holders: 0 };
  loadedCustomBuilds.set(key, loaded);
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
        loadedCustomBuilds.delete(key);
        unregisterCustomCards(loaded);
      }
    },
  };
}
