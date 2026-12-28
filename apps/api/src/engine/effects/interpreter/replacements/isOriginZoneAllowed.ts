import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { ZoneRef } from "@aegis/shared/effects/ir/filters/zones";

type OriginZoneParams = { filter: Filter | undefined; originZone: ZoneRef | undefined };

export function isOriginZoneAllowed({ filter, originZone }: OriginZoneParams): boolean {
  if (filter?.zone === undefined) {
    return true;
  }
  if (originZone === undefined) {
    return false;
  }
  if (Array.isArray(filter.zone)) {
    return filter.zone.includes(originZone);
  }
  return filter.zone === originZone;
}
