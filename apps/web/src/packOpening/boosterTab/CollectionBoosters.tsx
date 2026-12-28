import { useMemo, useState } from "react";
import { useTranslation } from "@/i18n/useTranslation";
import type { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";
import { BoosterBestPulls } from "@/packOpening/boosterTab/BoosterBestPulls";
import { BoosterLastPack } from "@/packOpening/boosterTab/BoosterLastPack";
import { BoosterOddsCard } from "@/packOpening/boosterTab/BoosterOddsCard";
import { BoosterPackHero } from "@/packOpening/boosterTab/BoosterPackHero";
import { listBestBoxPulls } from "@/packOpening/boosterTab/listBestBoxPulls";
import { listBoosterOdds } from "@/packOpening/boosterTab/listBoosterOdds";
import { listBoosterSetCards } from "@/packOpening/boosterTab/listBoosterSetCards";
import { listOpenedPackCards } from "@/packOpening/boosterTab/listOpenedPackCards";
import { findBestPull } from "@/packOpening/findBestPull";
import { getPackCardKey } from "@/packOpening/getPackCardKey";
import { listBoosterSets } from "@/packOpening/listBoosterSets";
import { resolveBoosterRegion } from "@/packOpening/resolveBoosterRegion";
import { useBoosterProgress } from "@/packOpening/useBoosterProgress";
import "@/packOpening/boosterTab/boosterTab.css";

const BEST_PULL_LIMIT = 5;

type CollectionBoostersParams = {
  onOpen?: () => void;
};

export function CollectionBoosters({ onOpen }: CollectionBoostersParams) {
  const { t } = useTranslation();
  const { progress, startBox } = useBoosterProgress();
  const sets = useMemo(listBoosterSets, []);
  const activeBox = progress.activeBox;
  const [selectedSetId, setSelectedSetId] = useState(
    () => sets.find((set) => set.setId === activeBox?.setId)?.setId ?? sets[0]?.setId,
  );
  const [selectedRegion, setSelectedRegion] = useState<BoosterRegion | undefined>(activeBox?.region);
  const boosterSet = sets.find((set) => set.setId === selectedSetId) ?? sets[0];
  const region = resolveBoosterRegion({ setId: boosterSet?.setId ?? "", region: selectedRegion });
  const model = useMemo(
    () => (boosterSet ? getBoosterBoxModel({ setId: boosterSet.setId, region }) : undefined),
    [boosterSet, region],
  );
  const eligible = useMemo(
    () => new Map((boosterSet ? listBoosterSetCards(boosterSet) : []).map((card) => [getPackCardKey(card), card])),
    [boosterSet],
  );
  const odds = useMemo(
    () => (boosterSet && model ? listBoosterOdds({ setId: boosterSet.setId, cards: boosterSet.cards, model }) : []),
    [boosterSet, model],
  );

  if (!boosterSet || !model) {
    return <p className="booster-tab__empty">{t("redesign.collection.booster.empty")}</p>;
  }

  const box =
    activeBox?.setId === boosterSet.setId && resolveBoosterRegion(activeBox) === region ? activeBox : undefined;
  const packs = box?.packs ?? [];
  const lastPack = packs.at(-1);
  const lastPackCards = lastPack ? listOpenedPackCards({ pack: lastPack, eligible }) : [];
  const bestPulls = listBestBoxPulls({ packs, eligible, limit: BEST_PULL_LIMIT });

  const boosterSetId = boosterSet.setId;
  const openPacks = () => {
    if (!box || box.packs.length >= model.packsPerBox) {
      startBox({ setId: boosterSetId, region });
    }
    onOpen?.();
  };

  return (
    <div className="booster-tab">
      <div className="booster-tab__main">
        <section className="booster-card booster-stage" aria-label={boosterSet.setId}>
          <BoosterPackHero
            boosterSet={boosterSet}
            sets={sets}
            model={model}
            region={region}
            onSelectSet={setSelectedSetId}
            onSelectRegion={setSelectedRegion}
            onOpen={onOpen ? openPacks : undefined}
          />
          {lastPackCards.length > 0 ? (
            <BoosterLastPack cards={lastPackCards} bestPull={findBestPull(lastPackCards)} packNumber={packs.length} />
          ) : null}
        </section>
      </div>
      <aside className="booster-tab__rail">
        <BoosterBestPulls pulls={bestPulls} />
        <BoosterOddsCard odds={odds} model={model} region={region} />
      </aside>
    </div>
  );
}
