import { useId, useMemo, useRef, type ReactNode } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomScriptProblem } from "@aegis/shared/customCards/script/CustomScriptProblem";
import { getUtf8Length } from "@aegis/shared/customCards/script/getUtf8Length";
import { fixScriptProblem } from "@/customCards/editor/effects/fixScriptProblem";
import { getScriptProblemMessage } from "@/customCards/editor/effects/getScriptProblemMessage";
import { LimitMeter } from "@/customCards/lab/shared/LimitMeter";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  text: string;
  problems: readonly CustomScriptProblem[];
  hasLastValidScript: boolean;
  guide: ReactNode;
  onClose: () => void;
  onChange: (change: { text: string; isTyping: boolean }) => void;
};

const BYTES_PER_KB = 1_024;
const LISTED_PROBLEMS_MAX = 5;
const MIN_LINES = 12;

function getCompactSize(text: string): number {
  try {
    return getUtf8Length(JSON.stringify(JSON.parse(text)));
  } catch {
    return getUtf8Length(text);
  }
}

export function ScriptJsonEditor({ text, problems, hasLastValidScript, guide, onClose, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const size = useMemo(() => getCompactSize(text), [text]);
  const lines = text.split("\n");
  const problemLines = new Set(problems.map(({ line }) => line));

  function goToLine(line: number) {
    const start = lines.slice(0, line - 1).reduce((length, current) => length + current.length + 1, 0);
    textRef.current?.focus();
    textRef.current?.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0));
  }

  return (
    <section className="cc-json-editor" aria-labelledby={`${id}-title`}>
      <header>
        <h3 id={`${id}-title`}>{t("customCards.editor.json.title")}</h3>
        <Button variant="ghost" size="sm" icon={Icons.X} onClick={onClose}>
          {t("customCards.editor.json.close")}
        </Button>
      </header>
      <p id={`${id}-note`}>{t("customCards.editor.json.note")}</p>
      {guide}
      {problems.length > 0 ? (
        <div className="cc-json-problem-box">
          <ul id={`${id}-problems`} className="cc-json-problems" role="alert">
            {problems.slice(0, LISTED_PROBLEMS_MAX).map((problem, index) => {
              const { line, suggestion } = problem;
              const fixedText = fixScriptProblem({ text, problem });
              return (
                <li key={index}>
                  <Icons.CircleAlert size={16} />
                  <span>{getScriptProblemMessage({ problem, t })}</span>
                  {line === undefined ? null : (
                    <button type="button" className="cc-text-action" onClick={() => goToLine(line)}>
                      {t("customCards.editor.json.line", { line })}
                    </button>
                  )}
                  {suggestion !== undefined && fixedText !== undefined ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onChange({ text: fixedText, isTyping: false })}
                    >
                      {t("customCards.editor.json.fix", { suggestion })}
                    </Button>
                  ) : null}
                </li>
              );
            })}
            {problems.length > LISTED_PROBLEMS_MAX ? (
              <li>{t("customCards.editor.json.more", { count: problems.length - LISTED_PROBLEMS_MAX })}</li>
            ) : null}
          </ul>
          <small>
            {t(hasLastValidScript ? "customCards.editor.json.showingLast" : "customCards.editor.json.showingNothing")}
          </small>
        </div>
      ) : null}
      <div className="cc-json-code">
        <ol aria-hidden="true">
          {Array.from({ length: Math.max(MIN_LINES, lines.length) }, (_, index) => (
            <li key={index} data-problem={problemLines.has(index + 1) || undefined}>
              {index + 1}
            </li>
          ))}
        </ol>
        <textarea
          ref={textRef}
          aria-label={t("customCards.editor.json.label")}
          aria-describedby={problems.length > 0 ? `${id}-problems` : `${id}-note`}
          aria-invalid={problems.length > 0 || undefined}
          rows={Math.max(MIN_LINES, lines.length)}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          value={text}
          onChange={(event) => onChange({ text: event.target.value, isTyping: true })}
        />
      </div>
      <LimitMeter
        label={t("customCards.editor.json.size")}
        value={Math.ceil((size / BYTES_PER_KB) * 10) / 10}
        limit={customCardLimits.scriptMaxBytes / BYTES_PER_KB}
      />
    </section>
  );
}
