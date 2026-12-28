import { useMemo } from "react";
import { drawBoosterPack } from "@aegis/shared/packOpening/drawBoosterPack";
import { countBoosterPackCards } from "@aegis/shared/packOpening/countBoosterPackCards";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";
import { BOOSTER_BOX_PACK_COUNT } from "@/packOpening/BoosterProgress";
import { listBoosterSets } from "@/packOpening/listBoosterSets";
import { planBoosterBox } from "@/packOpening/planBoosterBox";
import { useBoosterProgress } from "@/packOpening/useBoosterProgress";
import type { PackOpeningSource } from "@/packOpening/PackOpeningSource";

type DrawParams = { setId: string; count: number };

export function useSoloPackOpeningSource(): PackOpeningSource {
  const { progress, saveFailed, recordPacks, ensurePlannedBox, startBox, startNextBox } = useBoosterProgress();
  const sets = useMemo(listBoosterSets, []);
  const activeModel = progress.activeBox ? getBoosterBoxModel(progress.activeBox) : undefined;
  function drawPacks({ setId, count }: DrawParams) {
    const set = sets.find((candidate) => candidate.setId === setId);
    if (!set) {
      return [];
    }
    const box = ensurePlannedBox({
      setId,
      createHits: ({ region }) => planBoosterBox({ setId, region, cards: set.cards, random: Math.random }),
    });
    const model = getBoosterBoxModel(box);
    if (!model || count < 1 || count > model.packsPerBox - box.packs.length) {
      return [];
    }
    const packs = Array.from({ length: count }, (_, index) =>
      drawBoosterPack({
        setId,
        cards: set.cards,
        random: Math.random,
        hit: box.hits?.[box.packs.length + index],
        layout: model.layout,
      }),
    );
    return recordPacks({ setId, packs }) ? packs : [];
  }
  return {
    sets,
    initialSetId: sets.find((set) => set.setId === progress.activeBox?.setId)?.setId ?? sets[0]?.setId ?? "BT1",
    progress,
    saveFailed,
    totalPacks: activeModel?.packsPerBox ?? BOOSTER_BOX_PACK_COUNT,
    cardsPerPack: activeModel ? countBoosterPackCards(activeModel.layout) : undefined,
    drawPacks,
    startBox: (setId) => startBox({ setId }),
    startNextBox,
  };
}
