import { Switch } from "@/design/primitives";
import { setAutoHatchEnabled, useAutoHatch } from "@/game/autoHatch";
import { cardConfirmationModeLabelKey } from "@/game/cardConfirmation/cardConfirmationModeLabelKey";
import { cardConfirmationModeValues } from "@/game/cardConfirmation/cardConfirmationModeValues";
import { cardConfirmationPreference } from "@/game/cardConfirmation/cardConfirmationPreference";
import { arenaInputPreference } from "@/game/input/arenaInputPreference";
import { useArenaInputEnabled } from "@/game/input/useArenaInputEnabled";
import { MatchSettingSelect } from "@/game/screen/layout/MatchSettingSelect";
import { MatchSettingsGroup } from "@/game/screen/layout/MatchSettingsGroup";
import { setSkipNothingToDoEnabled } from "@/game/skipNothingToDo/setSkipNothingToDoEnabled";
import { useSkipNothingToDo } from "@/game/skipNothingToDo/useSkipNothingToDo";
import { useTranslation } from "@/i18n/useTranslation";

export function ArenaGameplaySettings() {
  const { t } = useTranslation();
  const cardConfirmationMode = cardConfirmationPreference.useMode();
  const autoHatch = useAutoHatch();
  const skipNothingToDo = useSkipNothingToDo();
  const arenaInputEnabled = useArenaInputEnabled();
  return (
    <MatchSettingsGroup title={t("settings.sectionGameplay")} titleHidden>
      <MatchSettingSelect
        label={t("settings.cardConfirmation")}
        description={t("settings.cardConfirmationDesc")}
        value={cardConfirmationMode}
        options={cardConfirmationModeValues.map((mode) => ({
          value: mode,
          label: t(cardConfirmationModeLabelKey(mode)),
        }))}
        onChange={cardConfirmationPreference.setMode}
      />
      <Switch
        checked={autoHatch}
        label={t("settings.autoHatch")}
        description={t("settings.autoHatchDesc")}
        onChange={setAutoHatchEnabled}
      />
      <Switch
        checked={skipNothingToDo}
        label={t("settings.skipNothingToDo")}
        description={t("settings.skipNothingToDoDesc")}
        onChange={setSkipNothingToDoEnabled}
      />
      <Switch
        checked={arenaInputEnabled}
        label={t("settings.arenaInput")}
        description={t("settings.arenaInputDesc")}
        onChange={arenaInputPreference.setEnabled}
      />
    </MatchSettingsGroup>
  );
}
