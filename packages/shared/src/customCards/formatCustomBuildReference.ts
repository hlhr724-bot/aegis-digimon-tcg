import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import { isCustomBuildNumber } from "#shared/customCards/isCustomBuildNumber";
import { isCustomSetId } from "#shared/customCards/isCustomSetId";

export function formatCustomBuildReference({ setId, build }: CustomBuildReference): string {
  if (!isCustomSetId(setId) || !isCustomBuildNumber(build)) {
    throw new Error(`Invalid custom build: ${setId}:${build}`);
  }
  return `${setId}:${build}`;
}
