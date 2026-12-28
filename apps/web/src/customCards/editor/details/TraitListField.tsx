import { useId, useState, type KeyboardEvent } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/details.css";

type Props = {
  label: string;
  traits: readonly string[];
  suggestions: readonly string[];
  maxTraits: number;
  problem: string | undefined;
  onChange: (traits: string[]) => void;
};

export function TraitListField({ label, traits, suggestions, maxTraits, problem, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState("");
  const isFull = traits.length >= maxTraits;

  function addTyped() {
    const trait = text.trim();
    if (trait !== "" && !traits.includes(trait) && !isFull) {
      onChange([...traits, trait]);
    }
    setText("");
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTyped();
    }
  }

  return (
    <div className="aegis-field">
      <label className="aegis-field__label" htmlFor={id}>
        {label}
      </label>
      {traits.length > 0 ? (
        <ul className="cc-trait-list">
          {traits.map((trait) => (
            <li key={trait}>
              <span>{trait}</span>
              <button
                type="button"
                aria-label={t("customCards.editor.traits.remove", { trait })}
                onClick={() => onChange(traits.filter((current) => current !== trait))}
              >
                <Icons.X size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {isFull ? null : (
        <div className="cc-trait-input">
          <input
            id={id}
            className="aegis-field__control"
            list={`${id}-suggestions`}
            maxLength={customCardLimits.traitMaxLength}
            autoComplete="off"
            enterKeyHint="done"
            value={text}
            aria-describedby={`${id}-hint`}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKey}
            onBlur={addTyped}
          />
          <button
            type="button"
            className="aegis-button aegis-button--secondary aegis-button--sm"
            aria-label={t("customCards.editor.traits.add", { label })}
            disabled={text.trim() === ""}
            onClick={addTyped}
          >
            <Icons.Plus size={16} />
          </button>
          <datalist id={`${id}-suggestions`}>
            {suggestions.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </div>
      )}
      <span id={`${id}-hint`} className="aegis-field__message">
        {t(isFull ? "customCards.editor.traits.full" : "customCards.editor.traits.hint", { limit: maxTraits })}
      </span>
      <FieldProblem message={problem} />
    </div>
  );
}
