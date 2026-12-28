import type { ReactNode } from "react";
import { ScriptStatus } from "@/customCards/editor/draft/ScriptStatus";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import { Icons, type IconComponent } from "@/design/icons";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  status: ScriptStatus;
  problemCount: number;
  suggestionStatus: SuggestionStatus;
  children?: ReactNode;
};

const STATUS_VIEWS: Record<ScriptStatus, { icon: IconComponent; labelKey: TranslationKey }> = {
  noText: { icon: Icons.CircleCheck, labelKey: "customCards.editor.status.noText" },
  automatic: { icon: Icons.CircleCheck, labelKey: "customCards.editor.status.automatic" },
  unconfirmed: { icon: Icons.Eye, labelKey: "customCards.editor.status.unconfirmed" },
  invalid: { icon: Icons.CircleAlert, labelKey: "customCards.editor.status.problems" },
  manual: { icon: Icons.Hand, labelKey: "customCards.editor.status.manual" },
};
const PROGRESS_KEYS: Partial<Record<SuggestionStatus, TranslationKey>> = {
  loading: "customCards.editor.suggestion.loading",
  limited: "customCards.editor.suggestion.limited",
};

export function ScriptStatusLine({ status, problemCount, suggestionStatus, children }: Props) {
  const { t } = useTranslation();
  const isOneProblem = status === ScriptStatus.INVALID.value && problemCount === 1;
  const { icon: Icon, labelKey } = STATUS_VIEWS[status];
  const progressKey = PROGRESS_KEYS[suggestionStatus];
  return (
    <div className="cc-script-status" data-status={status}>
      <p role="status">
        <Icon size={20} />
        <b>{t(isOneProblem ? "customCards.editor.status.oneProblem" : labelKey, { count: problemCount })}</b>
        {progressKey ? (
          <span>
            <Icons.Clock size={14} />
            {t(progressKey)}
          </span>
        ) : null}
      </p>
      {children}
    </div>
  );
}
