import type { CardDefinition } from "@aegis/shared";
import type { BoosterBoxModel } from "@aegis/shared/packOpening/BoosterBoxModel";
import { BoosterOddsKind } from "@/packOpening/boosterTab/BoosterOddsKind";
import { getPackCardRarity } from "@aegis/shared/packOpening/getPackCardRarity";
import { listPackAlternateArts } from "@aegis/shared/packOpening/listPackAlternateArts";

type BoosterOddsEntry = (typeof BoosterOddsKind)[keyof typeof BoosterOddsKind];

export type BoosterOdds =
  | { kind: BoosterOddsEntry; slotsPerPack: number; isMinimum: boolean }
  | { kind: BoosterOddsEntry; perBox: number };

type Params = {
  setId: string;
  cards: readonly CardDefinition[];
  model: BoosterBoxModel;
};

export function listBoosterOdds({ setId, cards, model }: Params): BoosterOdds[] {
  const rarities = new Set(cards.map((card) => getPackCardRarity({ card, setId })));
  const hits: [BoosterOddsEntry, number, boolean][] = [
    [BoosterOddsKind.SUPER_RARE, model.superRare, rarities.has(BoosterOddsKind.SUPER_RARE.value)],
    [BoosterOddsKind.ULTRA_RARE, model.ultimateRare, rarities.has(BoosterOddsKind.ULTRA_RARE.value)],
    [BoosterOddsKind.SECRET_RARE, model.secretRare, rarities.has(BoosterOddsKind.SECRET_RARE.value)],
    [BoosterOddsKind.ALTERNATE_ART, model.alternateArt, listPackAlternateArts({ cards, setId }).length > 0],
  ];
  const availableHits = hits
    .filter(([, perBox, available]) => available && perBox > 0)
    .map(([kind, perBox]) => ({ kind, perBox }));
  const rare: BoosterOdds =
    model.layout.rare > 0
      ? { kind: BoosterOddsKind.RARE, slotsPerPack: model.layout.rare, isMinimum: true }
      : {
          kind: BoosterOddsKind.RARE,
          perBox: availableHits.reduce((remaining, { perBox }) => remaining - perBox, model.packsPerBox),
        };
  return [
    { kind: BoosterOddsKind.COMMON, slotsPerPack: model.layout.common, isMinimum: false },
    { kind: BoosterOddsKind.UNCOMMON, slotsPerPack: model.layout.uncommon, isMinimum: false },
    rare,
    ...availableHits,
  ];
}
