import type { Filter } from "@aegis/shared/effects/ir/filters/filter";

export function getPlacedOptionFilter(name: string): Filter {
  return { kind: ["Option"], nameOrTrait: [{ match: "nameExact", tokens: [name] }] };
}
