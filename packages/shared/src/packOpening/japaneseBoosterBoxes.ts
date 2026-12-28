import type { BoosterBoxModel } from "#shared/packOpening/BoosterBoxModel";

type JapaneseBoosterFamily = BoosterBoxModel & {
  productUrls: Readonly<Record<string, string>>;
};

const BOOSTER: BoosterBoxModel = {
  packsPerBox: 24,
  layout: { common: 4, uncommon: 1, rare: 0 },
  superRare: 3.5,
  ultimateRare: 0,
  secretRare: 4 / 12,
  alternateArt: 8 / 12,
  hasSharedPremiumSlot: true,
  sourceUrls: [
    "https://note.com/look6hand/n/nd66949113893",
    "https://cuberoomblog.com/dezica-secretcrisis-matome/",
    "https://app.digicamoe.cn/Package/BT-1",
  ],
};

const EXTRA_BOOSTER: BoosterBoxModel = {
  packsPerBox: 24,
  layout: { common: 4, uncommon: 1, rare: 0 },
  superRare: 3,
  ultimateRare: 0,
  secretRare: 3 / 12,
  alternateArt: 1.5,
  hasSharedPremiumSlot: false,
  sourceUrls: [
    "https://premium.gamepedia.jp/toreca/archives/32573",
    "https://tcgtalk.com/guides/digital-world-shambala-pull-rates",
    "https://cuberoomblog.com/dezica-secretcrisis-matome/",
  ],
};

const THEME_BOOSTER: BoosterBoxModel = {
  packsPerBox: 12,
  layout: { common: 8, uncommon: 2, rare: 1 },
  superRare: 3,
  ultimateRare: 0,
  secretRare: 7 / 24,
  alternateArt: 1,
  hasSharedPremiumSlot: false,
  sourceUrls: ["https://cuberoomblog.com/degica-classic-collection-atari/"],
};

export const japaneseBoosterBoxes: readonly JapaneseBoosterFamily[] = [
  {
    ...BOOSTER,
    productUrls: {
      BT4: "https://digimoncard.com/products/pack/ver4.php",
      BT5: "https://digimoncard.com/products/pack/ver5.php",
      BT6: "https://digimoncard.com/products/pack/ver6.php",
      BT7: "https://digimoncard.com/products/pack/ver7.php",
      BT8: "https://digimoncard.com/products/pack/ver8.php",
      BT9: "https://digimoncard.com/products/pack/ver9.php",
      BT10: "https://digimoncard.com/products/pack/ver10.php",
      BT11: "https://digimoncard.com/products/pack/ver11.php",
      BT12: "https://digimoncard.com/products/pack/ver12/special/",
      BT13: "https://digimoncard.com/products/pack/ver13/special/",
      BT14: "https://digimoncard.com/products/pack/ver14/special/",
      BT15: "https://digimoncard.com/products/pack/ver15/",
      BT16: "https://digimoncard.com/products/pack/ver16/",
      BT17: "https://digimoncard.com/products/pack/ver17/",
      BT21: "https://digimoncard.com/products/pack/ver21/",
      BT22: "https://digimoncard.com/products/pack/ver22/",
      BT23: "https://digimoncard.com/products/pack/ver23/",
      BT24: "https://digimoncard.com/products/pack/ver24/",
    },
  },
  {
    ...BOOSTER,
    ultimateRare: 1.5,
    sourceUrls: [...BOOSTER.sourceUrls, "https://premium.gamepedia.jp/toreca/archives/39011"],
    productUrls: {
      BT25: "https://digimoncard.com/products/pack/ver25/",
      BT26: "https://digimoncard.com/products/pack/ver26/",
    },
  },
  {
    ...EXTRA_BOOSTER,
    productUrls: {
      EX7: "https://digimoncard.com/products/pack/ex-07/",
      EX8: "https://digimoncard.com/products/pack/ex-08/",
      EX9: "https://digimoncard.com/products/pack/ex-09/",
      EX10: "https://digimoncard.com/products/pack/ex-10/",
      EX11: "https://digimoncard.com/products/pack/ex-11/",
    },
  },
  {
    ...EXTRA_BOOSTER,
    ultimateRare: 1,
    productUrls: {
      EX12: "https://digimoncard.com/products/pack/ex-12/",
      EX13: "https://digimoncard.com/products/pack/ex-13/",
    },
  },
  {
    ...THEME_BOOSTER,
    productUrls: {
      EX1: "https://digimoncard.com/products/pack/ex-01.php",
      EX2: "https://digimoncard.com/products/pack/ex-02.php",
      EX3: "https://digimoncard.com/products/pack/ex-03.php",
      EX4: "https://digimoncard.com/products/pack/ex-04/special/",
      EX5: "https://digimoncard.com/products/pack/ex-05/special/",
      EX6: "https://digimoncard.com/products/pack/ex-06/",
    },
  },
];
