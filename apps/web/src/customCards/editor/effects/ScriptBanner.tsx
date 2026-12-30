import { readPrintedTiming } from "@aegis/shared/customCards/readPrintedTiming";
import type { ReactNode } from "react";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import { Icons, type IconComponent } from "@/design/icons";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  status: ScriptStatus;
  isKeptManual: boolean;
  hasBehavior: boolean;
  problemCount: number;
  sentences: readonly { id: string; row: SentenceRow }[];
  suggestionStatus: SuggestionStatus;
  children?: ReactNode;
};

type Message = { title: TranslationKey; body?: TranslationKey; note?: TranslationKey };

const ICONS: Record<ScriptStatus, IconComponent> = {
  noText: Icons.CircleCheck,
  automatic: Icons.CircleCheck,
  unconfirmed: Icons.Eye,
  invalid: Icons.CircleAlert,
  manual: Icons.Hand,
};
const WAITING_TITLES: Partial<Record<SuggestionStatus, TranslationKey>> = {
  loading: "customCards.editor.suggestion.loading",
  limited: "customCards.editor.suggestion.limited",
};

type MessageParams = Omit<Props, "sentences" | "children"> & { understood: number; total: number };

function getUnderstoodTitle({ understood, total }: { understood: number; total: number }): TranslationKey {
  if (understood > 0) {
    return "customCards.editor.banner.someUnderstood";
  }
  return total === 1 ? "customCards.editor.banner.oneNotUnderstood" : "customCards.editor.banner.noneUnderstood";
}

function getManualMessage({ isKeptManual, suggestionStatus, understood, total }: MessageParams): Message {
  const note = "customCards.editor.manual.cost";
  if (isKeptManual) {
    return { title: "customCards.editor.manual.title", note };
  }
  const waitingTitle = WAITING_TITLES[suggestionStatus];
  if (waitingTitle) {
    return { title: waitingTitle };
  }
  if (suggestionStatus === SuggestionStatus.FAILED.value) {
    return { title: "customCards.editor.suggestion.failed", body: "customCards.editor.suggestion.failedBody", note };
  }
  if (total === 0) {
    return { title: "customCards.editor.status.manual", note };
  }
  return {
    title: getUnderstoodTitle({ understood, total }),
    body: "customCards.editor.confirm.leftBody",
    note: "customCards.editor.banner.manualUntilThen",
  };
}

function getUnconfirmedMessage({ hasBehavior, suggestionStatus, understood, total }: MessageParams): Message {
  const note = "customCards.editor.confirm.saveNote";
  if (suggestionStatus === SuggestionStatus.LIMITED.value) {
    return { title: "customCards.editor.suggestion.limited", note };
  }
  if (suggestionStatus === SuggestionStatus.FAILED.value) {
    return { title: "customCards.editor.suggestion.failed", body: "customCards.editor.suggestion.failedBody", note };
  }
  if (!hasBehavior) {
    return { title: "customCards.editor.confirm.nothing", body: "customCards.editor.confirm.nothingBody" };
  }
  const left = total - understood;
  if (left === 0) {
    return { title: "customCards.editor.confirm.title", note };
  }
  return {
    title: left === 1 ? "customCards.editor.confirm.oneLeft" : "customCards.editor.confirm.manyLeft",
    body: "customCards.editor.confirm.leftBody",
    note,
  };
}

function getMessage(params: MessageParams): Message {
  switch (params.status) {
    case ScriptStatus.NO_TEXT.value:
      return { title: "customCards.editor.status.noText" };
    case ScriptStatus.AUTOMATIC.value:
      return { title: "customCards.editor.status.automatic", body: "customCards.editor.status.automaticBody" };
    case ScriptStatus.INVALID.value:
      return {
        title:
          params.problemCount === 1 ? "customCards.editor.status.oneProblem" : "customCards.editor.status.problems",
        body: "customCards.editor.status.problemsBody",
      };
    case ScriptStatus.UNCONFIRMED.value:
      return getUnconfirmedMessage(params);
    case ScriptStatus.MANUAL.value:
      return getManualMessage(params);
  }
}

export function ScriptBanner({ sentences, children, ...state }: Props) {
  const { t } = useTranslation();
  const { status, problemCount } = state;
  const missing = sentences.filter(({ row }) => !isSentenceCovered(row));
  const total = sentences.length;
  const understood = total - missing.length;
  const message = getMessage({ ...state, understood, total });
  const clause = missing[0]?.row.clause;
  const canFinish = clause && (clause.digivolutionCostRange || readPrintedTiming(clause.text));
  const { title, body, note }: Message =
    message.title === "customCards.editor.banner.oneNotUnderstood" && canFinish
      ? { title: "customCards.editor.confirm.oneMissing", note: "customCards.editor.confirm.saveNote" }
      : message;
  const counts = { count: problemCount, understood, total, left: missing.length };
  const listsMissing = body === "customCards.editor.confirm.leftBody";
  const Icon = ICONS[status];
  return (
    <div className="cc-script-status" data-status={status} tabIndex={-1}>
      <Icon size={20} />
      <div role="status">
        <b>{t(title, counts)}</b>
        {body ? <p>{t(body, counts)}</p> : null}
        {listsMissing ? (
          <ul className="cc-missing-sentences" aria-label={t("customCards.editor.confirm.missingList")}>
            {missing.map(({ id, row }) => (
              <li key={id}>
                <button type="button" onClick={() => document.getElementById(id)?.focus()}>
                  {row.clause.text}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {note ? <small>{t(note)}</small> : null}
      </div>
      {children ? <div className="cc-script-status-actions">{children}</div> : null}
    </div>
  );
}
