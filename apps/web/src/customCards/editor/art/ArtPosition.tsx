import { useId } from "react";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";
import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/art/art.css";

type Props = { crop: CustomCardArtCrop; onChange: (crop: CustomCardArtCrop) => void };

const CONTROLS: readonly { field: keyof CustomCardArtCrop; labelKey: TranslationKey; min: number; max: number }[] = [
  { field: "zoom", labelKey: "customCards.editor.art.zoom", min: 1, max: 3 },
  { field: "offsetX", labelKey: "customCards.editor.art.horizontal", min: -1, max: 1 },
  { field: "offsetY", labelKey: "customCards.editor.art.vertical", min: -1, max: 1 },
];
const SLIDER_STEP = 0.02;

export function ArtPosition({ crop, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <section className="cc-art-position" aria-labelledby={id}>
      <header>
        <h2 id={id}>{t("customCards.editor.art.position")}</h2>
        <Button variant="ghost" size="sm" icon={Icons.RotateCcw} onClick={() => onChange(defaultCustomCardArtCrop)}>
          {t("customCards.editor.art.resetPosition")}
        </Button>
      </header>
      {CONTROLS.map(({ field, labelKey, min, max }) => (
        <label key={field}>
          <span>{t(labelKey)}</span>
          <input
            type="range"
            min={min}
            max={max}
            step={SLIDER_STEP}
            value={crop[field]}
            aria-valuetext={`${Math.round(crop[field] * 100)}%`}
            onChange={(event) => onChange({ ...crop, [field]: Number(event.target.value) })}
          />
        </label>
      ))}
    </section>
  );
}
