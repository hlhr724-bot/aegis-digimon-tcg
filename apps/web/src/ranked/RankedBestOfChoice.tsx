import type { MatchBestOf } from "@aegis/shared/matchFormat";
import { useTranslation } from "@/i18n/useTranslation";

type RankedBestOfChoiceProps = {
  options: MatchBestOf[];
  value: MatchBestOf;
  onChange: (bestOf: MatchBestOf) => void;
};

export function RankedBestOfChoice({ options, value, onChange }: RankedBestOfChoiceProps) {
  const { t } = useTranslation();
  return (
    <div
      className="lobby-private-toggle"
      role="radiogroup"
      aria-label={`${t("ranked.queue.ranked")} · ${t("lobby.format.label")}`}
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
          {t(option === 3 ? "lobby.format.bestOf3" : "lobby.format.bestOf1")}
        </button>
      ))}
    </div>
  );
}
