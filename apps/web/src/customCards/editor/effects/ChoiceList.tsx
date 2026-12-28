import { useState } from "react";
import { SearchField } from "@/customCards/lab/shared/SearchField";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Choice = { value: string; label: string; note?: string };

type Props = {
  label: string;
  choices: readonly Choice[];
  selected?: string;
  onChoose: (value: string) => void;
};

const SEARCHABLE_LENGTH = 10;

export function ChoiceList({ label, choices, selected, onChoose }: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/);
  const found = choices.filter((choice) => {
    const text = `${choice.value} ${choice.label} ${choice.note ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return (
    <div className="cc-choice-list">
      {choices.length > SEARCHABLE_LENGTH ? (
        <SearchField label={t("customCards.editor.choice.search")} value={search} onChange={setSearch} />
      ) : null}
      <ul aria-label={label}>
        {found.map((choice) => (
          <li key={choice.value}>
            <button
              type="button"
              aria-pressed={selected === undefined ? undefined : choice.value === selected}
              onClick={() => onChoose(choice.value)}
            >
              <span>
                {choice.label}
                {choice.note ? <small>{choice.note}</small> : null}
              </span>
              {choice.value === selected ? <Icons.Check size={18} /> : null}
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 ? <p role="status">{t("customCards.editor.choice.none")}</p> : null}
    </div>
  );
}
