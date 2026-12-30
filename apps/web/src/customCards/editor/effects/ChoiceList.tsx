import { useState } from "react";
import { SearchField } from "@/customCards/lab/shared/SearchField";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Choice = { value: string; label: string; note?: string };

type Props = {
  label: string;
  choices: readonly Choice[];
  matches?: readonly Choice[];
  selected?: string;
  onChoose: (value: string) => void;
};

const SEARCHABLE_LENGTH = 10;

export function ChoiceList({ label, choices, matches = [], selected, onChoose }: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/);
  const isFound = ({ value, label: name, note = "" }: Choice) => {
    const text = `${value} ${name} ${note}`.toLowerCase();
    return words.every((word) => text.includes(word));
  };
  const foundMatches = matches.filter(isFound);
  const found = choices.filter(isFound);

  function renderChoices(shown: readonly Choice[], listLabel: string) {
    return (
      <ul aria-label={listLabel}>
        {shown.map((choice) => (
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
    );
  }

  return (
    <div className="cc-choice-list">
      {choices.length + matches.length > SEARCHABLE_LENGTH ? (
        <SearchField label={t("customCards.editor.choice.search")} value={search} onChange={setSearch} />
      ) : null}
      {foundMatches.length > 0 ? (
        <>
          <h3>{t("customCards.editor.choice.matches")}</h3>
          {renderChoices(foundMatches, t("customCards.editor.choice.matches"))}
          {found.length > 0 ? <h3>{t("customCards.editor.choice.others")}</h3> : null}
        </>
      ) : null}
      {found.length > 0
        ? renderChoices(found, foundMatches.length > 0 ? t("customCards.editor.choice.others") : label)
        : null}
      {found.length + foundMatches.length === 0 ? <p role="status">{t("customCards.editor.choice.none")}</p> : null}
    </div>
  );
}
