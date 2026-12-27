import { useState } from "react";
import { Switch } from "@/design/primitives";
import { SEQUENTIAL_PACING_ENABLED } from "@/features";
import { setEffectConfirmationHoldEnabled, useEffectConfirmationHold } from "@/game/effectConfirmationHold";
import { EFFECT_PROMPT_POSITIONS, setEffectPromptPosition, useEffectPromptPosition } from "@/game/effectPromptPosition";
import { cardNoticesPreference } from "@/game/cardNotices/cardNoticesPreference";
import { MatchLogDisplay } from "@/game/log/MatchLogDisplay";
import { matchLogDisplayPreference } from "@/game/log/matchLogDisplayPreference";
import { useMatchLogDisplay } from "@/game/log/useMatchLogDisplay";
import { NOTICE_DURATION_LABELS, NOTICE_DURATIONS, setNoticeDuration, useNoticeDuration } from "@/game/noticeDuration";
import { noticeGroupingPreference } from "@/game/noticeGrouping/noticeGroupingPreference";
import { useNoticeGrouping } from "@/game/noticeGrouping/useNoticeGrouping";
import { NoticeSize } from "@/game/noticeSize/NoticeSize";
import { noticeSizePreference } from "@/game/noticeSize/noticeSizePreference";
import { useNoticeSize } from "@/game/noticeSize/useNoticeSize";
import { finaleZoomPreference } from "@/game/overlay/match/finaleZoomPreference";
import { EFFECT_SPEEDS, getEffectSpeed, setEffectSpeed, type EffectSpeed } from "@/game/pacing";
import { MatchSettingSelect } from "@/game/screen/layout/MatchSettingSelect";
import { MatchSettingsGroup } from "@/game/screen/layout/MatchSettingsGroup";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";

const EFFECT_SPEED_LABELS: Record<EffectSpeed, TranslationKey> = {
  slow: "settings.effectSpeedSlow",
  normal: "settings.effectSpeedNormal",
  fast: "settings.effectSpeedFast",
};

export function ArenaNoticeSettings() {
  const { t } = useTranslation();
  const noticeDuration = useNoticeDuration();
  const noticeSize = useNoticeSize();
  const cardNotices = cardNoticesPreference.useEnabled();
  const noticeGrouping = useNoticeGrouping();
  const matchLogDisplay = useMatchLogDisplay();
  const effectPromptPosition = useEffectPromptPosition();
  const effectConfirmationHold = useEffectConfirmationHold();
  const finaleZoomEnabled = finaleZoomPreference.useEnabled();
  const [effectSpeed, setEffectSpeedChoice] = useState<EffectSpeed>(getEffectSpeed);
  return (
    <>
      <MatchSettingsGroup title={t("redesign.arena.settings.notices")} titleHidden>
        <MatchSettingSelect
          label={t("settings.noticeSize")}
          description={t("settings.noticeSizeDesc")}
          value={noticeSize.value}
          options={Object.values(NoticeSize).map((entry) => ({ value: entry.value, label: t(entry.labelKey) }))}
          onChange={noticeSizePreference.set}
        />
        <MatchSettingSelect
          label={t("settings.noticeDuration")}
          description={t("settings.noticeDurationDesc")}
          value={noticeDuration}
          options={NOTICE_DURATIONS.map((duration) => ({
            value: duration,
            label: t(NOTICE_DURATION_LABELS[duration]),
          }))}
          onChange={setNoticeDuration}
        />
        <Switch
          checked={cardNotices}
          label={t("settings.cardNotices")}
          description={t("settings.cardNoticesDesc")}
          onChange={cardNoticesPreference.setEnabled}
        />
        <Switch
          checked={noticeGrouping}
          label={t("settings.noticeGrouping")}
          description={t("settings.noticeGroupingDesc")}
          onChange={noticeGroupingPreference.setEnabled}
        />
        <MatchSettingSelect
          label={t("settings.matchLogDisplay")}
          description={t("settings.matchLogDisplayDesc")}
          value={matchLogDisplay.value}
          options={Object.values(MatchLogDisplay).map((entry) => ({ value: entry.value, label: t(entry.labelKey) }))}
          onChange={matchLogDisplayPreference.set}
        />
      </MatchSettingsGroup>
      <MatchSettingsGroup title={t("redesign.arena.settings.effects")}>
        <MatchSettingSelect
          label={t("settings.effectPromptPosition")}
          description={t("settings.effectPromptPositionDesc")}
          value={effectPromptPosition}
          options={EFFECT_PROMPT_POSITIONS.map((position) => ({
            value: position,
            label: t(position === "center" ? "settings.effectPromptCenter" : "settings.effectPromptLeft"),
          }))}
          onChange={setEffectPromptPosition}
        />
        {SEQUENTIAL_PACING_ENABLED ? (
          <MatchSettingSelect
            label={t("settings.effectSpeed")}
            description={t("settings.effectSpeedDesc")}
            value={effectSpeed}
            options={EFFECT_SPEEDS.map((speed) => ({ value: speed, label: t(EFFECT_SPEED_LABELS[speed]) }))}
            onChange={(speed) => {
              setEffectSpeed(speed);
              setEffectSpeedChoice(speed);
            }}
          />
        ) : null}
        <Switch
          checked={effectConfirmationHold}
          label={t("settings.effectConfirmationHold")}
          description={t("settings.effectConfirmationHoldDesc")}
          onChange={setEffectConfirmationHoldEnabled}
        />
        <Switch
          checked={finaleZoomEnabled}
          label={t("settings.finaleZoom")}
          onChange={finaleZoomPreference.setEnabled}
        />
      </MatchSettingsGroup>
    </>
  );
}
