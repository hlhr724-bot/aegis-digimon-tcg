import type { CardDefinition } from "@aegis/shared";
import type { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import { BoxHit } from "@aegis/shared/packOpening/BoxHit";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";
import { getPackCardRarity } from "@aegis/shared/packOpening/getPackCardRarity";
import { listPackAlternateArts } from "@aegis/shared/packOpening/listPackAlternateArts";

type Params = {
  setId: string;
  region?: BoosterRegion;
  cards: readonly CardDefinition[];
  random: () => number;
};

type PremiumParams = {
  alternateArt: number;
  secretRare: number;
  hasSharedPremiumSlot: boolean;
  random: () => number;
};

function roundAtRandom(expected: number, random: () => number): number {
  const whole = Math.floor(expected);
  return whole + (random() < expected - whole ? 1 : 0);
}

function planPremiumHits({ alternateArt, secretRare, hasSharedPremiumSlot, random }: PremiumParams) {
  if (!hasSharedPremiumSlot || alternateArt === 0) {
    return {
      alternateArts: alternateArt > 0 ? roundAtRandom(alternateArt, random) : 0,
      secretRares: secretRare > 0 ? roundAtRandom(secretRare, random) : 0,
    };
  }
  const total = roundAtRandom(Math.round((alternateArt + secretRare) * 10) / 10, random);
  const secretRares = roundAtRandom(secretRare, random);
  return { alternateArts: total - secretRares, secretRares };
}

export function planBoosterBox({ setId, region, cards, random }: Params): BoxHit[] {
  const model = getBoosterBoxModel({ setId, region });
  if (!model) {
    throw new Error("booster_region_unavailable");
  }
  const rarities = new Set(cards.map((card) => getPackCardRarity({ card, setId })));
  const { alternateArts, secretRares } = planPremiumHits({
    alternateArt: listPackAlternateArts({ cards, setId }).length > 0 ? model.alternateArt : 0,
    secretRare: rarities.has(BoxHit.SECRET_RARE.value) ? model.secretRare : 0,
    hasSharedPremiumSlot: model.hasSharedPremiumSlot,
    random,
  });
  const allocations: [BoxHit, number][] = [
    [BoxHit.ALTERNATE_ART.value, alternateArts],
    [BoxHit.SECRET_RARE.value, secretRares],
    [BoxHit.ULTRA_RARE.value, rarities.has(BoxHit.ULTRA_RARE.value) ? roundAtRandom(model.ultimateRare, random) : 0],
    [BoxHit.SUPER_RARE.value, rarities.has(BoxHit.SUPER_RARE.value) ? roundAtRandom(model.superRare, random) : 0],
  ];
  const hits = allocations
    .flatMap(([hit, count]) => Array.from({ length: count }, () => hit))
    .slice(0, model.packsPerBox);
  while (hits.length < model.packsPerBox) {
    hits.push(BoxHit.RARE.value);
  }
  for (let index = hits.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [hits[index], hits[swap]] = [hits[swap]!, hits[index]!];
  }
  return hits;
}
