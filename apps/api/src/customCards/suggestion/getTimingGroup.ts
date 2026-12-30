import { CONTINUOUS_TRIGGERS } from "@aegis/shared/effects/printedClauses";
import type { EffectFrame } from "#api/customCards/suggestion/TimingFrame";
import { TimingGroup } from "#api/customCards/suggestion/TimingGroup";

export function getTimingGroup(effects: readonly EffectFrame[]): TimingGroup | undefined {
  if (effects.some(({ trigger }) => trigger === "Rule")) {
    return undefined;
  }
  const continuousCount = effects.filter(({ trigger }) => CONTINUOUS_TRIGGERS.has(trigger)).length;
  if (continuousCount === 0) {
    return TimingGroup.TRIGGERED.value;
  }
  return continuousCount === effects.length ? TimingGroup.CONTINUOUS.value : undefined;
}
