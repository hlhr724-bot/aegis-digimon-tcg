import type { BoosterPackLayout } from "#shared/packOpening/BoosterBoxModel";
import { BOOSTER_PACK_HIT_SLOTS } from "#shared/packOpening/BoosterPackSlots";

export function countBoosterPackCards({ common, uncommon, rare }: BoosterPackLayout): number {
  return common + uncommon + rare + BOOSTER_PACK_HIT_SLOTS;
}
