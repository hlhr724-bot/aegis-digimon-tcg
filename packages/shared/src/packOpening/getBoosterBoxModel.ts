import type { BoosterBoxModel } from "#shared/packOpening/BoosterBoxModel";
import {
  BOOSTER_PACK_COMMON_SLOTS,
  BOOSTER_PACK_RARE_SLOTS,
  BOOSTER_PACK_UNCOMMON_SLOTS,
} from "#shared/packOpening/BoosterPackSlots";
import { BoosterRegion } from "#shared/packOpening/BoosterRegion";
import { getChineseBoosterBox } from "#shared/packOpening/getChineseBoosterBox";
import { getPackPullRates } from "#shared/packOpening/getPackPullRates";
import { japaneseBoosterBoxes } from "#shared/packOpening/japaneseBoosterBoxes";

type Params = {
  setId: string;
  region?: BoosterRegion;
};

const WORLD_PACKS_PER_BOX = 24;

function getWorldBoosterBox(setId: string): BoosterBoxModel {
  const rates = getPackPullRates({ setId });
  return {
    packsPerBox: WORLD_PACKS_PER_BOX,
    layout: {
      common: BOOSTER_PACK_COMMON_SLOTS,
      uncommon: BOOSTER_PACK_UNCOMMON_SLOTS,
      rare: BOOSTER_PACK_RARE_SLOTS,
    },
    superRare: rates.superRare * WORLD_PACKS_PER_BOX,
    ultimateRare: rates.ultimateRare * WORLD_PACKS_PER_BOX,
    secretRare: rates.secretRare * WORLD_PACKS_PER_BOX,
    alternateArt: rates.alternateArt * WORLD_PACKS_PER_BOX,
    hasSharedPremiumSlot: false,
    label: rates.label,
    limitation: rates.limitation,
    sourceUrls: [],
  };
}

function getJapaneseBoosterBox(setId: string): BoosterBoxModel | undefined {
  const family = japaneseBoosterBoxes.find(({ productUrls }) => Object.hasOwn(productUrls, setId));
  if (!family) {
    return undefined;
  }
  const { productUrls, ...model } = family;
  return { ...model, sourceUrls: [productUrls[setId]!, ...model.sourceUrls] };
}

export function getBoosterBoxModel({ setId, region = BoosterRegion.WORLD.value }: Params): BoosterBoxModel | undefined {
  switch (region) {
    case BoosterRegion.JAPAN.value:
      return getJapaneseBoosterBox(setId);
    case BoosterRegion.CHINA.value:
      return getChineseBoosterBox(setId);
    case BoosterRegion.WORLD.value:
      return getWorldBoosterBox(setId);
  }
}
