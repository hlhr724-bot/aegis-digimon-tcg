import { useId, useRef } from "react";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/details.css";

type Props = {
  section: CustomTextSection;
  text: string;
  problem: string | undefined;
  onChange: (text: string) => void;
};

const INSERTS: Record<CustomTextSection, readonly string[]> = {
  effect: ["[On Play]", "[When Digivolving]", "[When Attacking]", "[Main]", "[Once Per Turn]", "<Blocker>", "<Draw 1>"],
  inherited: ["[When Attacking]", "[Your Turn]", "[Once Per Turn]", "<Jamming>", "<Draw 1>"],
  security: ["[Security]", "<Draw 1>"],
};

export function CardTextField({ section, text, problem, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const label = t(getTextSectionKey(section));

  function insert(marker: string) {
    const field = textRef.current;
    const start = field?.selectionStart ?? text.length;
    const end = field?.selectionEnd ?? text.length;
    const before = text.slice(0, start);
    const after = text.slice(end);
    const inserted = `${/(^|\s)$/.test(before) ? "" : " "}${marker}${/^\s/.test(after) ? "" : " "}`;
    onChange(`${before}${inserted}${after}`);
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + inserted.length, start + inserted.length);
    });
  }

  return (
    <div className="aegis-field cc-text-field">
      <label className="aegis-field__label" htmlFor={id}>
        {label}
      </label>
      <output aria-hidden="true">
        {text.length}/{customCardLimits.cardTextMaxLength}
      </output>
      <div className="cc-insert-bar" role="group" aria-label={t("customCards.editor.text.insertBar", { label })}>
        {INSERTS[section].map((marker) => (
          <button
            key={marker}
            type="button"
            aria-label={t("customCards.editor.text.insert", { marker })}
            onClick={() => insert(marker)}
          >
            {marker}
          </button>
        ))}
      </div>
      <textarea
        ref={textRef}
        id={id}
        className="aegis-field__control"
        rows={3}
        value={text}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldProblem id={`${id}-problem`} message={problem} />
    </div>
  );
}
