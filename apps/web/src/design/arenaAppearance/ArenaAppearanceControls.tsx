import { useId } from "react";
import { ArenaUiScale } from "@/design/arenaAppearance/ArenaUiScale";
import { EffectTransparency } from "@/design/arenaAppearance/EffectTransparency";
import { arenaAppearancePreference } from "@/design/arenaAppearance/arenaAppearancePreference";
import { FieldCardAlignment } from "@/design/arenaAppearance/FieldCardAlignment";
import { getFieldCardAlignment } from "@/design/arenaAppearance/getFieldCardAlignment";
import { getMemoryMarkerInk } from "@/design/arenaAppearance/getMemoryMarkerInk";
import { Icons } from "@/design/icons";
import { Side } from "@/game/side";
import { useTranslation } from "@/i18n/useTranslation";
import "@/design/arenaAppearance/arenaAppearance.css";

const ALIGNMENT_PREVIEW_LANES = [
  { id: "front", count: 3 },
  { id: "support", count: 2 },
] as const;

type FieldCardAlignmentPreviewParams = {
  alignment: FieldCardAlignment;
};

function FieldCardAlignmentPreview({ alignment }: FieldCardAlignmentPreviewParams) {
  return (
    <div className="arena-alignment-preview" data-alignment={alignment} aria-hidden="true">
      {ALIGNMENT_PREVIEW_LANES.map((lane) => (
        <div key={lane.id} className="arena-alignment-preview__lane" data-lane={lane.id}>
          <div className="arena-alignment-preview__cards">
            {Array.from({ length: lane.count }, (_, index) => (
              <span key={index} className="arena-alignment-preview__card" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ArenaAppearanceControls() {
  const id = useId();
  const { t } = useTranslation();
  const appearance = arenaAppearancePreference.useAppearance();
  return (
    <div className="arena-appearance-controls">
      <div className="arena-appearance-controls__row">
        <label htmlFor={`${id}-scale`}>{t("settings.boardScale")}</label>
        <select
          id={`${id}-scale`}
          value={appearance.scale}
          aria-describedby={`${id}-scale-help`}
          onChange={(event) => {
            const scale = Object.values(ArenaUiScale).find((entry) => entry.value === event.target.value);
            if (scale) {
              arenaAppearancePreference.setAppearance({ ...appearance, scale: scale.value });
            }
          }}
        >
          {Object.values(ArenaUiScale).map((entry) => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </select>
        <small id={`${id}-scale-help`}>{t("settings.boardScaleDescription")}</small>
      </div>
      <div className="arena-appearance-controls__row">
        <label htmlFor={`${id}-alignment`}>{t("settings.fieldCardAlignment")}</label>
        <select
          id={`${id}-alignment`}
          value={appearance.alignment}
          onChange={(event) => {
            const alignment = getFieldCardAlignment(event.target.value).value;
            arenaAppearancePreference.setAppearance({ ...appearance, alignment });
          }}
        >
          {Object.values(FieldCardAlignment).map((entry) => (
            <option key={entry.value} value={entry.value}>
              {t(entry.labelKey)}
            </option>
          ))}
        </select>
        <FieldCardAlignmentPreview alignment={appearance.alignment} />
      </div>
      <div className="arena-appearance-controls__row">
        <label htmlFor={`${id}-transparency`}>{t("settings.promptTransparency")}</label>
        <select
          id={`${id}-transparency`}
          value={appearance.transparency}
          aria-describedby={`${id}-transparency-help`}
          onChange={(event) => {
            const transparency = Object.values(EffectTransparency).find((entry) => entry.value === event.target.value);
            if (transparency) {
              arenaAppearancePreference.setAppearance({ ...appearance, transparency: transparency.value });
            }
          }}
        >
          {Object.values(EffectTransparency).map((entry) => (
            <option key={entry.value} value={entry.value}>
              {t(entry.labelKey)}
            </option>
          ))}
        </select>
        <small id={`${id}-transparency-help`}>{t("settings.promptTransparencyDescription")}</small>
      </div>
      <div className="arena-appearance-controls__row">
        <fieldset className="arena-memory-colors">
          <legend>{t("settings.memoryMarkerColors")}</legend>
          {Object.values(Side).map((side) => {
            const color = appearance.memoryColors[side];
            return (
              <label key={side}>
                <span aria-hidden="true" style={{ backgroundColor: color, color: getMemoryMarkerInk(color) }} />
                {side === Side.Viewer ? t("game.yourTurn") : t("game.opponentsTurn")}
                <Icons.Pencil size={14} />
                <input
                  type="color"
                  value={color}
                  onChange={(event) => {
                    arenaAppearancePreference.setAppearance({
                      ...appearance,
                      memoryColors: { ...appearance.memoryColors, [side]: event.target.value },
                    });
                  }}
                />
              </label>
            );
          })}
        </fieldset>
      </div>
      <button type="button" onClick={arenaAppearancePreference.resetAppearance}>
        {t("settings.resetArenaAppearance")}
      </button>
    </div>
  );
}
