import type { BoosterProgress } from "@/packOpening/BoosterProgress";
import { countBoosterPackCards } from "@aegis/shared/packOpening/countBoosterPackCards";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";
import type { PackCard } from "@aegis/shared/packOpening/PackCard";

type Params = {
  progress: BoosterProgress;
  setId: string;
  packs: readonly (readonly PackCard[])[];
  openedAt: number;
};

export function appendOpenedPacks({ progress, setId, packs, openedAt }: Params): BoosterProgress {
  const current = progress.activeBox?.setId === setId ? progress.activeBox : { setId, packs: [] };
  const model = getBoosterBoxModel(current);
  if (!model) {
    return progress;
  }
  const remaining = model.packsPerBox - current.packs.length;
  const cardsPerPack = countBoosterPackCards(model.layout);
  if (packs.length === 0 || packs.length > remaining || packs.some((pack) => pack.length !== cardsPerPack)) {
    return progress;
  }
  const entries = packs.map((cards) => ({ openedAt, cards: cards.map(({ cardId, artId }) => ({ cardId, artId })) }));
  return { version: 2, activeBox: { ...current, setId, packs: [...current.packs, ...entries] } };
}
