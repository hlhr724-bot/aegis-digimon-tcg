import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import { formatTiming } from "#api/customCards/suggestion/formatTiming";
import { placeFlags } from "#api/customCards/suggestion/placeFlags";

export function getEffectTiming(effect: CardEffect): string {
  const label = PRINTED_TIMING_LABELS[effect.trigger] ?? "";
  const places = placeFlags.filter(([place, flag]) => effect[flag] === true && place !== label);
  return formatTiming({ label, places: places.map(([place]) => place) });
}
