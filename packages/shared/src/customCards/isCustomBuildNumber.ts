import { customCardLimits } from "#shared/customCards/customCardLimits";

export function isCustomBuildNumber(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= customCardLimits.buildNumberMax;
}
