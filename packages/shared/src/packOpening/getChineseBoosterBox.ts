import type { BoosterBoxModel } from "#shared/packOpening/BoosterBoxModel";
import { chineseProductionRatios } from "#shared/packOpening/chineseProductionRatios";

const PACKS_PER_BOX = 24;
const CARDS_PER_BOX = PACKS_PER_BOX * 6;
const SECRET_RARES_PER_BOX = 4 / 12;

function countCardsPerBox(percent: number): number {
  return Math.round((percent / 100) * CARDS_PER_BOX * 10) / 10;
}

export function getChineseBoosterBox(setId: string): BoosterBoxModel | undefined {
  if (!Object.hasOwn(chineseProductionRatios, setId)) {
    return undefined;
  }
  const ratio = chineseProductionRatios[setId]!;
  const ultimateRare = ratio.hasUltimateRare ? 1 : 0;
  return {
    packsPerBox: PACKS_PER_BOX,
    layout: { common: 4, uncommon: 1, rare: 0 },
    superRare: countCardsPerBox(ratio.superAndUltimateRarePercent) - ultimateRare,
    ultimateRare,
    secretRare: SECRET_RARES_PER_BOX,
    alternateArt: countCardsPerBox(ratio.premiumPercent) - SECRET_RARES_PER_BOX,
    hasSharedPremiumSlot: true,
    label: `Simplified Chinese ${setId} production ratio`,
    limitation:
      "SR with UR, and alternate arts with SEC and SP, are official group totals rounded to 0.1 card per box. The SEC share follows BTC-01 (4 in 12 boxes), one UR per box is the official gain over sets without UR, and the common and uncommon split follows the Japanese BT-17 pack. SP cards count as alternate arts.",
    sourceUrls: [
      ratio.sourceUrl,
      "https://app.digicamoe.cn/Package/BTC-01",
      "https://cuberoomblog.com/dezica-secretcrisis-matome/",
    ],
  };
}
