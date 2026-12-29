import { useId, useMemo, useRef, useState } from "react";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { listInsertMarkers } from "@/customCards/editor/details/listInsertMarkers";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/details.css";

type Props = {
  section: CustomTextSection;
  text: string;
  totalLength?: number;
  problem: string | undefined;
  onChange: (text: string) => void;
};

export function CardTextField({ section, text, totalLength = text.length, problem, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const label = t(getTextSectionKey(section));
  const [showsAllMarkers, setShowsAllMarkers] = useState(false);
  const { common, more } = useMemo(() => listInsertMarkers(section), [section]);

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
        {totalLength}/{customCardLimits.cardTextMaxLength}
      </output>
      <div
        className="cc-insert-bar"
        data-open={showsAllMarkers || undefined}
        role="group"
        aria-label={t("customCards.editor.text.insertBar", { label })}
      >
        {[...common, ...(showsAllMarkers ? more : [])].map((marker) => (
          <button
            key={marker}
            type="button"
            aria-label={t("customCards.editor.text.insert", { marker })}
            onClick={() => insert(marker)}
          >
            {marker}
          </button>
        ))}
        <button
          type="button"
          className="cc-insert-more"
          aria-expanded={showsAllMarkers}
          aria-label={t(showsAllMarkers ? "customCards.editor.text.fewerNamed" : "customCards.editor.text.moreNamed", {
            label,
          })}
          onClick={() => setShowsAllMarkers(!showsAllMarkers)}
        >
          {t(showsAllMarkers ? "customCards.editor.text.fewer" : "customCards.editor.text.more")}
        </button>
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
