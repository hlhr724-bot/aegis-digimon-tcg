import type { DeckFormat } from "@aegis/shared/deckFormat";
import { useTranslation } from "@/i18n/useTranslation";
import { deckFormatLabel } from "@/screens/deckFormatLabel";

type RankedFormatChoiceProps = {
  options: DeckFormat[];
  value: DeckFormat;
  onChange: (format: DeckFormat) => void;
};

export function RankedFormatChoice({ options, value, onChange }: RankedFormatChoiceProps) {
  const { t } = useTranslation();
  return (
    <div
      className="lobby-private-toggle"
      role="radiogroup"
      aria-label={`${t("ranked.queue.ranked")} · ${t("ranked.season.format")}`}
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          className={value === option ? "is-selected" : undefined}
          onClick={() => onChange(option)}
        >
          {deckFormatLabel(option, t)}
        </button>
      ))}
    </div>
  );
}
