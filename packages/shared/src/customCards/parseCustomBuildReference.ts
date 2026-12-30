import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import { isCustomBuildNumber } from "#shared/customCards/isCustomBuildNumber";
import { isCustomSetId } from "#shared/customCards/isCustomSetId";

export function parseCustomBuildReference(value: unknown): CustomBuildReference | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const match = /^([^:]+):([1-9]\d*)$/.exec(value);
  const setId = match?.[1];
  const build = Number(match?.[2]);
  return isCustomSetId(setId) && isCustomBuildNumber(build) ? { setId, build } : undefined;
}
