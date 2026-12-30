import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { TimingGroup } from "#api/customCards/suggestion/TimingGroup";

export type EffectFrame = Omit<CardEffect, "actions" | "keywords">;

export interface TimingFrame {
  group: TimingGroup;
  effects: EffectFrame[];
}
