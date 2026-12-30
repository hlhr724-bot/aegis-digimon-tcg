import type { CustomScriptSuggestion } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import type { UsedScriptSuggestion } from "@/customCards/editor/effects/useScriptSuggestion";
import { keywordExample } from "@/customCards/lab/workspace/keywordExample";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = UsedScriptSuggestion & {
  isAutomatic: boolean;
  isDifferent: boolean;
  onUse: (suggestion: CustomScriptSuggestion) => void;
};

export function KeywordReading({ suggestion, status, isAutomatic, isDifferent, retry, onUse }: Props) {
  const { t } = useTranslation();
  if (status === SuggestionStatus.IDLE.value) {
    return null;
  }
  if (status === SuggestionStatus.FAILED.value) {
    return (
      <div className="cc-script-status" data-status="manual">
        <Icons.CircleAlert size={20} />
        <b role="status">{t("customCards.editor.suggestion.failed")}</b>
        <div className="cc-script-status-actions">
          <Button variant="secondary" size="sm" icon={Icons.RotateCcw} onClick={retry}>
            {t("customCards.action.retry")}
          </Button>
        </div>
      </div>
    );
  }
  if (status !== SuggestionStatus.READY.value || !suggestion) {
    return (
      <div className="cc-script-status" data-status="manual">
        <Icons.Eye size={20} />
        <b role="status">
          {t(
            status === SuggestionStatus.LIMITED.value
              ? "customCards.editor.suggestion.limited"
              : "customCards.editor.suggestion.loading",
          )}
        </b>
      </div>
    );
  }
  if (!isAutomatic) {
    return isDifferent && suggestion.isComplete ? (
      <div className="cc-script-status" data-status="unconfirmed">
        <Icons.Eye size={20} />
        <b role="status">{t("cardLab.keywords.different")}</b>
        <div className="cc-script-status-actions">
          <Button variant="secondary" size="sm" onClick={() => onUse(suggestion)}>
            {t("cardLab.keywords.useReading")}
          </Button>
        </div>
      </div>
    ) : null;
  }
  if (suggestion.isComplete) {
    return (
      <div className="cc-script-status" data-status="automatic">
        <Icons.CircleCheck size={20} />
        <b role="status">{t("cardLab.keywords.understood")}</b>
      </div>
    );
  }
  const total = suggestion.clauses.length;
  const understood = suggestion.clauses.filter(({ effectCount }) => effectCount > 0).length;
  return (
    <div className="cc-script-status" data-status="manual">
      <Icons.CircleAlert size={20} />
      <div role="status">
        <b>
          {understood > 0
            ? t("customCards.editor.banner.someUnderstood", { understood, total })
            : t("cardLab.keywords.notUnderstood")}
        </b>
        <p>{t("cardLab.keywords.notUnderstoodBody", { example: keywordExample })}</p>
      </div>
    </div>
  );
}
