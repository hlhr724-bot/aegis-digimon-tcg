import { ArenaAppearanceControls } from "@/design/arenaAppearance/ArenaAppearanceControls";
import { hoverZoomPreference } from "@/design/hoverZoomPreference";
import { setOptionGroupingEnabled } from "@/design/optionGrouping/setOptionGroupingEnabled";
import { useOptionGrouping } from "@/design/optionGrouping/useOptionGrouping";
import { setPileCountsShown, usePileCountsShown } from "@/design/pileCounts";
import { Switch } from "@/design/primitives";
import { setTamerGroupingEnabled } from "@/design/tamerGrouping/setTamerGroupingEnabled";
import { useTamerGrouping } from "@/design/tamerGrouping/useTamerGrouping";
import { setTextScale, TEXT_SCALES, useTextScale, type TextScale } from "@/design/textScale";
import { useHoverZoomPreference } from "@/design/useHoverZoomPreference";
import { crowdedRowsPreference } from "@/game/arena3d/crowdedRows/crowdedRowsPreference";
import { useCrowdedRowsWrapped } from "@/game/arena3d/crowdedRows/useCrowdedRowsWrapped";
import { CompactHandSetting } from "@/game/compactHand/CompactHandSetting";
import { fieldMoveButtonsPreference } from "@/game/fieldOrder/fieldMoveButtonsPreference";
import { fieldScrollArrowsPreference } from "@/game/fieldScrollArrows/fieldScrollArrowsPreference";
import { useFieldScrollArrows } from "@/game/fieldScrollArrows/useFieldScrollArrows";
import { setHandAutoSortEnabled, useHandAutoSort } from "@/game/handAutoSort";
import { grandEntrancePixelsPreference } from "@/game/grandEntrance/grandEntrancePixelsPreference";
import { grandEntrancePreference } from "@/game/grandEntrance/grandEntrancePreference";
import { sidewaysSecurityPreference } from "@/game/sidewaysSecurity/sidewaysSecurityPreference";
import { useSidewaysSecurity } from "@/game/sidewaysSecurity/useSidewaysSecurity";
import { cardShinePreference } from "@/game/overlay/viewer/cardFoil/cardShinePreference";
import { cardViewer3dPreference } from "@/game/overlay/viewer/cardViewer3d/cardViewer3dPreference";
import { useCardViewer3dEnabled } from "@/game/overlay/viewer/cardViewer3d/useCardViewer3dEnabled";
import { MatchSettingSelect } from "@/game/screen/layout/MatchSettingSelect";
import { MatchSettingsGroup } from "@/game/screen/layout/MatchSettingsGroup";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";

const TEXT_SCALE_LABELS: Record<TextScale, TranslationKey> = {
  default: "settings.textSizeDefault",
  large: "settings.textSizeLarge",
  larger: "settings.textSizeLarger",
};

export function ArenaBoardSettings() {
  const { t } = useTranslation();
  const pileCountsShown = usePileCountsShown();
  const hoverZoom = useHoverZoomPreference();
  const fieldScrollArrows = useFieldScrollArrows();
  const moveButtonsShown = fieldMoveButtonsPreference.useShown();
  const sidewaysSecurity = useSidewaysSecurity();
  const grandEntrance = grandEntrancePreference.useEnabled();
  const grandEntrancePixels = grandEntrancePixelsPreference.useEnabled();
  const crowdedRowsWrapped = useCrowdedRowsWrapped();
  const cardViewer3d = useCardViewer3dEnabled();
  const cardShineEnabled = cardShinePreference.useEnabled();
  const textScale = useTextScale();
  const handAutoSort = useHandAutoSort();
  const groupIdenticalTamers = useTamerGrouping();
  const groupIdenticalOptions = useOptionGrouping();
  return (
    <>
      <MatchSettingsGroup title={t("redesign.arena.board.title")} titleHidden>
        <ArenaAppearanceControls />
        <MatchSettingSelect
          label={t("settings.textSize")}
          value={textScale}
          options={TEXT_SCALES.map((scale) => ({ value: scale, label: t(TEXT_SCALE_LABELS[scale]) }))}
          onChange={setTextScale}
        />
      </MatchSettingsGroup>
      <MatchSettingsGroup title={t("overlay.counterZoneField")}>
        <Switch
          checked={pileCountsShown}
          label={t("settings.pileCounts")}
          description={t("settings.pileCountsDesc")}
          onChange={setPileCountsShown}
        />
        <Switch
          checked={fieldScrollArrows}
          label={t("settings.fieldScrollArrows")}
          description={t("settings.fieldScrollArrowsDesc")}
          onChange={fieldScrollArrowsPreference.setShown}
        />
        <Switch
          checked={moveButtonsShown}
          label={t("settings.fieldMoveButtons")}
          description={t("settings.fieldMoveButtonsDesc")}
          onChange={fieldMoveButtonsPreference.setShown}
        />
        <Switch
          checked={sidewaysSecurity}
          label={t("settings.sidewaysSecurity")}
          description={t("settings.sidewaysSecurityDesc")}
          onChange={sidewaysSecurityPreference.setEnabled}
        />
        <Switch
          checked={crowdedRowsWrapped}
          label={t("settings.crowdedRows")}
          description={t("settings.crowdedRowsDesc")}
          onChange={crowdedRowsPreference.setWrapped}
        />
        <Switch
          checked={groupIdenticalTamers}
          label={t("settings.groupIdenticalTamers")}
          description={t("settings.groupIdenticalTamersDesc")}
          onChange={setTamerGroupingEnabled}
        />
        <Switch
          checked={groupIdenticalOptions}
          label={t("settings.groupIdenticalOptions")}
          description={t("settings.groupIdenticalOptionsDesc")}
          onChange={setOptionGroupingEnabled}
        />
      </MatchSettingsGroup>
      <MatchSettingsGroup title={t("overlay.counterZoneHand")}>
        <CompactHandSetting />
        <Switch
          checked={handAutoSort}
          label={t("settings.handAutoSort")}
          description={t("settings.handAutoSortDesc")}
          onChange={setHandAutoSortEnabled}
        />
      </MatchSettingsGroup>
      <MatchSettingsGroup title={t("redesign.collection.tabCards")}>
        <Switch checked={hoverZoom} label={t("settings.hoverZoom")} onChange={hoverZoomPreference.setEnabled} />
        <Switch
          checked={cardViewer3d}
          label={t("redesign.foundation.cardViewer3d.title")}
          description={t("redesign.foundation.cardViewer3d.description")}
          onChange={cardViewer3dPreference.setEnabled}
        />
        <Switch
          checked={cardShineEnabled}
          label={t("settings.cardShine")}
          description={t("settings.cardShineDesc")}
          onChange={cardShinePreference.setEnabled}
        />
      </MatchSettingsGroup>
      <MatchSettingsGroup title={t("settings.motion")}>
        <Switch
          checked={grandEntrance}
          label={t("settings.grandEntrance")}
          description={t("settings.grandEntranceDesc")}
          onChange={grandEntrancePreference.setEnabled}
        />
        {grandEntrance ? (
          <Switch
            checked={grandEntrancePixels}
            label={t("settings.grandEntrancePixels")}
            description={t("settings.grandEntrancePixelsDesc")}
            onChange={grandEntrancePixelsPreference.setEnabled}
          />
        ) : null}
      </MatchSettingsGroup>
    </>
  );
}
