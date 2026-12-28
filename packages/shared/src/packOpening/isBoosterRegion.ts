import { BoosterRegion } from "#shared/packOpening/BoosterRegion";

export function isBoosterRegion(value: unknown): value is BoosterRegion {
  return Object.values(BoosterRegion).some((region) => region.value === value);
}
