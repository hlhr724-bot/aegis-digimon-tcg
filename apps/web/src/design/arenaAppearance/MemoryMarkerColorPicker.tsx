import { useId, useState } from "react";
import { MemoryMarkerColor } from "@/design/arenaAppearance/MemoryMarkerColor";
import { getMemoryMarkerInk } from "@/design/arenaAppearance/getMemoryMarkerInk";
import { parseMemoryMarkerColor } from "@/design/arenaAppearance/parseMemoryMarkerColor";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";

const presets = Object.values(MemoryMarkerColor);

type MemoryMarkerColorPickerParams = {
  label: string;
  color: string;
  onChange: (color: string) => void;
};

export function MemoryMarkerColorPicker({ label, color, onChange }: MemoryMarkerColorPickerParams) {
  const { t } = useTranslation();
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const isCustom = !presets.some((preset) => preset.value === color);
  const previewStyle = { "--memory-marker-color": color, backgroundColor: color, color: getMemoryMarkerInk(color) };

  function selectColor(value: string) {
    setDraft(null);
    onChange(value);
  }

  function editHex(value: string) {
    const hex = value.trim();
    const parsed = parseMemoryMarkerColor(hex.startsWith("#") ? hex : `#${hex}`);
    if (parsed) {
      selectColor(parsed);
      return;
    }
    setDraft(value);
  }

  return (
    <div className="memory-color-picker" role="group" aria-labelledby={id}>
      <div className="memory-color-picker__heading">
        <span className="memory-color-picker__preview" aria-hidden="true" style={previewStyle}>
          3
        </span>
        <span id={id}>{label}</span>
      </div>
      <div className="memory-color-picker__presets">
        {presets.map((preset) => (
          <label key={preset.value} className="memory-color-picker__preset" title={t(preset.labelKey)}>
            <input
              type="radio"
              name={id}
              aria-label={t(preset.labelKey)}
              value={preset.value}
              checked={color === preset.value}
              onChange={() => selectColor(preset.value)}
            />
            <span aria-hidden="true" style={{ backgroundColor: preset.value, color: getMemoryMarkerInk(preset.value) }}>
              {color === preset.value && <Icons.Check size={15} />}
            </span>
          </label>
        ))}
      </div>
      <div className="memory-color-picker__editor">
        <label className="memory-color-picker__custom" data-selected={isCustom || undefined}>
          <span aria-hidden="true" style={isCustom ? previewStyle : undefined}>
            {isCustom && <Icons.Check size={13} />}
          </span>
          {t("settings.memoryMarkerCustom")}
          <input type="color" value={color} onChange={(event) => selectColor(event.target.value)} />
        </label>
        <input
          className="memory-color-picker__hex"
          type="text"
          aria-label="HEX"
          aria-invalid={draft !== null}
          spellCheck={false}
          autoComplete="off"
          placeholder="#RRGGBB"
          value={draft ?? color.toUpperCase()}
          onFocus={(event) => event.target.select()}
          onChange={(event) => editHex(event.target.value)}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.blur();
            }
          }}
        />
      </div>
    </div>
  );
}
