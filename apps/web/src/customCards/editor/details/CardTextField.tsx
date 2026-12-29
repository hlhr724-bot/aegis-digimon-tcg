import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { findEffectCompletions } from "@/customCards/editor/details/findEffectCompletions";
import { listInsertMarkers } from "@/customCards/editor/details/listInsertMarkers";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/details.css";

type Props = {
  section: CustomTextSection;
  text: string;
  totalLength?: number;
  focusOnOpen?: boolean;
  problem: string | undefined;
  onChange: (text: string) => void;
};
type Cursor = { start: number; end: number; browse?: boolean };

export function CardTextField({ section, text, totalLength = text.length, focusOnOpen, problem, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const listId = id + "-completions";
  const textRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const composing = useRef(false);
  const pendingCaret = useRef<number | null>(null);
  const label = t(getTextSectionKey(section));
  const [cursor, setCursor] = useState<Cursor>();
  const [active, setActive] = useState(0);
  const { common } = useMemo(() => listInsertMarkers(section), [section]);
  const matches = useMemo(() => cursor && findEffectCompletions({ text, section, ...cursor }), [cursor, section, text]);
  const selected = matches?.options[active];
  const isBrowsing = Boolean(matches && cursor?.browse);

  useEffect(() => {
    if (!focusOnOpen) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      const field = textRef.current;
      if (field) {
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [focusOnOpen]);

  useLayoutEffect(() => {
    const caret = pendingCaret.current;
    if (caret !== null) {
      pendingCaret.current = null;
      textRef.current?.setSelectionRange(caret, caret);
    }
    if (matches) {
      listRef.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
    }
  }, [text, matches, active]);

  function hide() {
    setCursor(undefined);
    setActive(0);
  }

  function updateCursor(field: HTMLTextAreaElement) {
    if (composing.current) {
      return;
    }
    const { selectionStart: start, selectionEnd: end } = field;
    setCursor({ start, end });
    setActive(0);
  }

  function toggleList() {
    const field = textRef.current;
    if (!field) {
      return;
    }
    field.focus();
    if (isBrowsing) {
      hide();
      return;
    }
    setCursor({ start: field.selectionStart, end: field.selectionEnd, browse: true });
    setActive(0);
  }

  function insert(marker: string) {
    const field = textRef.current;
    if (!field) {
      return;
    }
    const range = matches?.options.includes(marker) ? matches : undefined;
    const start = range?.start ?? field.selectionStart;
    const end = range?.end ?? field.selectionEnd;
    const before = text.slice(0, start);
    const after = text.slice(end);
    const content = marker.endsWith(".") && after.startsWith(".") ? marker.slice(0, -1) : marker;
    const inserted = `${/(^|[\s(])$/.test(before) ? "" : " "}${content}${/^[\s.,;:!?)]/.test(after) ? "" : " "}`;
    pendingCaret.current = start + inserted.length;
    field.focus();
    hide();
    onChange(`${before}${inserted}${after}`);
  }

  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (composing.current || event.nativeEvent.isComposing) {
      return;
    }
    if (event.ctrlKey && event.key === " ") {
      event.preventDefault();
      toggleList();
      return;
    }
    if (!matches || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      hide();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const count = matches.options.length;
      setActive((active + (event.key === "ArrowDown" ? 1 : -1) + count) % count);
    } else if (selected && (event.key === "Enter" || event.key === "Tab")) {
      event.preventDefault();
      insert(selected);
    }
  }

  return (
    <div className="aegis-field cc-text-field">
      <label className="aegis-field__label" htmlFor={id}>
        {label}
      </label>
      <output aria-hidden="true">
        {totalLength}/{customCardLimits.cardTextMaxLength}
      </output>
      <div className="cc-insert-tools">
        <div className="cc-insert-bar" role="group" aria-label={t("customCards.editor.text.insertBar", { label })}>
          {common.map((marker) => (
            <button
              key={marker}
              type="button"
              aria-label={t("customCards.editor.text.insert", { marker })}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => insert(marker)}
            >
              {marker}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="cc-insert-more"
          aria-expanded={isBrowsing}
          aria-controls={matches ? listId : undefined}
          aria-label={t(isBrowsing ? "customCards.editor.text.fewerNamed" : "customCards.editor.text.moreNamed", {
            label,
          })}
          onMouseDown={(event) => event.preventDefault()}
          onClick={toggleList}
        >
          {t(isBrowsing ? "customCards.editor.text.fewer" : "customCards.editor.text.more")}
        </button>
      </div>
      <div className="cc-completion-anchor">
        <textarea
          ref={textRef}
          id={id}
          className="aegis-field__control"
          rows={3}
          placeholder={common[0] ? `${common[0]} ＜Draw 1＞` : undefined}
          value={text}
          autoComplete="off"
          aria-autocomplete="list"
          aria-controls={matches ? listId : undefined}
          aria-activedescendant={selected ? listId + "-" + active : undefined}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
          onChange={(event) => {
            onChange(event.currentTarget.value);
            updateCursor(event.currentTarget);
          }}
          onSelect={(event) => {
            const field = event.currentTarget;
            if (cursor && (field.selectionStart !== cursor.start || field.selectionEnd !== cursor.end)) {
              updateCursor(field);
            }
          }}
          onKeyDown={handleKey}
          onBlur={hide}
          onCompositionStart={() => {
            composing.current = true;
            hide();
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            updateCursor(event.currentTarget);
          }}
        />
        {matches ? (
          <ul
            ref={listRef}
            id={listId}
            className="cc-effect-completions"
            role="listbox"
            onMouseDown={(event) => event.preventDefault()}
            aria-label={t("customCards.editor.text.insertBar", { label })}
          >
            {matches.options.map((option, index) => (
              <li
                id={listId + "-" + index}
                key={option}
                role="option"
                aria-selected={index === active}
                onClick={() => insert(option)}
              >
                <span>{option}</span>
                {index === active ? <kbd aria-hidden="true">↵</kbd> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <FieldProblem id={`${id}-problem`} message={problem} />
    </div>
  );
}
