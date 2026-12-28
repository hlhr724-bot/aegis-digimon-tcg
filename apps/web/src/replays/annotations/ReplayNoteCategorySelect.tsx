import { isReplayNoteCategory } from "@aegis/shared/replays/annotations/isReplayNoteCategory";
import { ReplayNoteCategory } from "@aegis/shared/replays/annotations/ReplayNoteCategory";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  value: ReplayNoteCategory | null;
  emptyLabel: TranslationKey;
  onChange: (category: ReplayNoteCategory | null) => void;
};

export function ReplayNoteCategorySelect({ value, emptyLabel, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <select
      className="aegis-field__control"
      aria-label={t("replayAnnotations.category")}
      value={value ?? ""}
      onChange={(event) => onChange(isReplayNoteCategory(event.target.value) ? event.target.value : null)}
    >
      <option value="">{t(emptyLabel)}</option>
      {Object.values(ReplayNoteCategory).map((category) => (
        <option key={category.value} value={category.value}>
          {t(category.label)}
        </option>
      ))}
    </select>
  );
}
