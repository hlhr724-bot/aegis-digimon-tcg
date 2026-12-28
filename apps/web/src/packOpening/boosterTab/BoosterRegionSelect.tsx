import { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";
import { isBoosterRegion } from "@aegis/shared/packOpening/isBoosterRegion";
import { useTranslation } from "@/i18n/useTranslation";
import type { TranslationKey } from "@/i18n/translationTypes";

type BoosterRegionSelectParams = {
  setId: string;
  region: BoosterRegion;
  onSelect: (region: BoosterRegion) => void;
};

const REGION_LABEL_KEYS: Record<BoosterRegion, TranslationKey> = {
  [BoosterRegion.WORLD.value]: "redesign.collection.booster.region.world",
  [BoosterRegion.JAPAN.value]: "redesign.collection.booster.region.japan",
  [BoosterRegion.CHINA.value]: "redesign.collection.booster.region.china",
};

export function BoosterRegionSelect({ setId, region, onSelect }: BoosterRegionSelectParams) {
  const { t } = useTranslation();
  return (
    <label className="booster-hero__set">
      <span>{t("redesign.collection.booster.region.label")}</span>
      <select
        value={region}
        onChange={(event) => {
          if (isBoosterRegion(event.target.value)) {
            onSelect(event.target.value);
          }
        }}
      >
        {Object.values(BoosterRegion).map(({ value }) => {
          const isAvailable = getBoosterBoxModel({ setId, region: value }) !== undefined;
          const label = t(REGION_LABEL_KEYS[value]);
          return (
            <option key={value} value={value} disabled={!isAvailable}>
              {isAvailable ? label : t("redesign.collection.booster.region.unavailable", { region: label })}
            </option>
          );
        })}
      </select>
    </label>
  );
}
