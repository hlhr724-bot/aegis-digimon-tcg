import { useTamerGrouping } from "@/design/tamerGrouping/useTamerGrouping";
import { setTamerGroupingEnabled } from "@/design/tamerGrouping/setTamerGroupingEnabled";
import { setOptionGroupingEnabled } from "@/design/optionGrouping/setOptionGroupingEnabled";
import { useOptionGrouping } from "@/design/optionGrouping/useOptionGrouping";
import { FieldLayout, setFieldLayout, useFieldLayout } from "@/design/fieldLayout";
import { setPileCountsShown, usePileCountsShown } from "@/design/pileCounts";
import { hoverZoomPreference } from "@/design/hoverZoomPreference";
import { useHoverZoomPreference } from "@/design/useHoverZoomPreference";
import { cardViewer3dPreference } from "@/game/overlay/viewer/cardViewer3d/cardViewer3dPreference";
import { cardShinePreference } from "@/game/overlay/viewer/cardFoil/cardShinePreference";
import { useCardViewer3dEnabled } from "@/game/overlay/viewer/cardViewer3d/useCardViewer3dEnabled";
import { setHandAutoSortEnabled, useHandAutoSort } from "@/game/handAutoSort";
import { SettingsGroup } from "@/screens/settingsGroup/SettingsGroup";
import { Switch } from "@/design/primitives";
import { crowdedRowsPreference } from "@/game/arena3d/crowdedRows/crowdedRowsPreference";
import { useCrowdedRowsWrapped } from "@/game/arena3d/crowdedRows/useCrowdedRowsWrapped";
import { CompactHandSetting } from "@/game/compactHand/CompactHandSetting";
import { fieldMoveButtonsPreference } from "@/game/fieldOrder/fieldMoveButtonsPreference";
import { fieldScrollArrowsPreference } from "@/game/fieldScrollArrows/fieldScrollArrowsPreference";
import { useFieldScrollArrows } from "@/game/fieldScrollArrows/useFieldScrollArrows";
import { grandEntrancePixelsPreference } from "@/game/grandEntrance/grandEntrancePixelsPreference";
import { grandEntrancePreference } from "@/game/grandEntrance/grandEntrancePreference";
import { sidewaysSecurityPreference } from "@/game/sidewaysSecurity/sidewaysSecurityPreference";
import { useSidewaysSecurity } from "@/game/sidewaysSecurity/useSidewaysSecurity";
import { useTranslation } from "@/i18n/useTranslation";

export function BoardSettingGroups() {
  const { t } = useTranslation();
  const fieldLayout = useFieldLayout();
  const groupIdenticalTamers = useTamerGrouping();
  const groupIdenticalOptions = useOptionGrouping();
  const pileCountsShown = usePileCountsShown();
  const hoverZoom = useHoverZoomPreference();
  const cardViewer3d = useCardViewer3dEnabled();
  const cardShineEnabled = cardShinePreference.useEnabled();
  const handAutoSort = useHandAutoSort();
  const fieldScrollArrows = useFieldScrollArrows();
  const moveButtonsShown = fieldMoveButtonsPreference.useShown();
  const sidewaysSecurity = useSidewaysSecurity();
  const crowdedRowsWrapped = useCrowdedRowsWrapped();
  const grandEntrance = grandEntrancePreference.useEnabled();
  const grandEntrancePixels = grandEntrancePixelsPreference.useEnabled();
  return (
    <>
      <SettingsGroup title={t("overlay.counterZoneField")}>
        <div className="settings-row">
          <Switch
            checked={pileCountsShown}
            label={t("settings.pileCounts")}
            description={t("settings.pileCountsDesc")}
            onChange={setPileCountsShown}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={fieldLayout === FieldLayout.Organized}
            label={t("settings.organizedField")}
            description={t("settings.organizedFieldDesc")}
            onChange={(next) => setFieldLayout(next ? FieldLayout.Organized : FieldLayout.Classic)}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={fieldScrollArrows}
            label={t("settings.fieldScrollArrows")}
            description={t("settings.fieldScrollArrowsDesc")}
            onChange={fieldScrollArrowsPreference.setShown}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={moveButtonsShown}
            label={t("settings.fieldMoveButtons")}
            description={t("settings.fieldMoveButtonsDesc")}
            onChange={fieldMoveButtonsPreference.setShown}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={sidewaysSecurity}
            label={t("settings.sidewaysSecurity")}
            description={t("settings.sidewaysSecurityDesc")}
            onChange={sidewaysSecurityPreference.setEnabled}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={crowdedRowsWrapped}
            label={t("settings.crowdedRows")}
            description={t("settings.crowdedRowsDesc")}
            onChange={crowdedRowsPreference.setWrapped}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={groupIdenticalTamers}
            label={t("settings.groupIdenticalTamers")}
            description={t("settings.groupIdenticalTamersDesc")}
            onChange={setTamerGroupingEnabled}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={groupIdenticalOptions}
            label={t("settings.groupIdenticalOptions")}
            description={t("settings.groupIdenticalOptionsDesc")}
            onChange={setOptionGroupingEnabled}
          />
        </div>
      </SettingsGroup>
      <SettingsGroup title={t("overlay.counterZoneHand")}>
        <div className="settings-row settings-row--stack">
          <CompactHandSetting />
        </div>
        <div className="settings-row">
          <Switch
            checked={handAutoSort}
            label={t("settings.handAutoSort")}
            description={t("settings.handAutoSortDesc")}
            onChange={setHandAutoSortEnabled}
          />
        </div>
      </SettingsGroup>
      <SettingsGroup title={t("redesign.collection.tabCards")}>
        <div className="settings-row">
          <Switch
            checked={hoverZoom}
            label={t("settings.hoverZoom")}
            description={t("settings.hoverZoomDesc")}
            onChange={hoverZoomPreference.setEnabled}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={cardViewer3d}
            label={t("redesign.foundation.cardViewer3d.title")}
            description={t("redesign.foundation.cardViewer3d.description")}
            onChange={cardViewer3dPreference.setEnabled}
          />
        </div>
        <div className="settings-row">
          <Switch
            checked={cardShineEnabled}
            label={t("settings.cardShine")}
            description={t("settings.cardShineDesc")}
            onChange={cardShinePreference.setEnabled}
          />
        </div>
      </SettingsGroup>
      <SettingsGroup title={t("settings.motion")}>
        <div className="settings-row">
          <Switch
            checked={grandEntrance}
            label={t("settings.grandEntrance")}
            description={t("settings.grandEntranceDesc")}
            onChange={grandEntrancePreference.setEnabled}
          />
        </div>
        {grandEntrance ? (
          <div className="settings-row">
            <Switch
              checked={grandEntrancePixels}
              label={t("settings.grandEntrancePixels")}
              description={t("settings.grandEntrancePixelsDesc")}
              onChange={grandEntrancePixelsPreference.setEnabled}
            />
          </div>
        ) : null}
      </SettingsGroup>
    </>
  );
}
