import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { EffectFrame } from "#api/customCards/suggestion/TimingFrame";

const bodyKeys: ReadonlySet<string> = new Set([
  "actions",
  "keywords",
  "effectKey",
  "isInherited",
  "description",
  "condition",
  "cost",
  "optional",
  "abortOnDecline",
]);

export function getEffectFrame(effect: CardEffect): EffectFrame {
  return Object.fromEntries(Object.entries(effect).filter(([key]) => !bodyKeys.has(key))) as unknown as EffectFrame;
}
