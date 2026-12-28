import type { ReactNode } from "react";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";
import { OfficialCardChips } from "@/customCards/editor/effects/OfficialCardChips";
import { OfficialWordings } from "@/customCards/editor/effects/OfficialWordings";
import { Icons } from "@/design/icons";
import { EffectText } from "@/game/EffectText";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  row: SentenceRow;
  isStale: boolean;
  isKeptManual: boolean;
  hasScript: boolean;
  onOpenCard: (cardId: string) => void;
  onUseWording: (wording: string) => void;
  children: ReactNode;
};

function getStateKey(row: SentenceRow): TranslationKey {
  const { clause, isUnderstood, isUnfinished } = row;
  if (isUnfinished) {
    return "customCards.editor.clause.unfinished";
  }
  if (!isSentenceCovered(row)) {
    return isUnderstood ? "customCards.editor.clause.noEffect" : "customCards.editor.clause.none";
  }
  if (!isUnderstood) {
    return "customCards.editor.clause.built";
  }
  if (clause.match === CustomClauseMatch.COMBINED.value) {
    return "customCards.editor.clause.combined";
  }
  return clause.match === CustomClauseMatch.ADAPTED.value
    ? "customCards.editor.clause.adapted"
    : "customCards.editor.clause.exact";
}

export function SentenceItem({ row, isStale, isKeptManual, hasScript, onOpenCard, onUseWording, children }: Props) {
  const { t } = useTranslation();
  const { clause, isUnderstood, isUnfinished } = row;
  const isCovered = isSentenceCovered(row);
  const needsChoice = !isCovered && !isUnfinished && !isKeptManual;
  const StateIcon = isCovered ? Icons.CircleCheck : Icons.CircleAlert;
  return (
    <li className="cc-sentence" data-covered={isCovered || undefined}>
      <div className="cc-sentence-printed">
        <p>
          <EffectText text={clause.text} />
        </p>
        <span className="cc-clause-state">
          <StateIcon size={16} />
          {t(getStateKey(row))}
        </span>
        <OfficialCardChips cardIds={clause.cardIds} onOpenCard={onOpenCard} />
      </div>
      <div className="cc-sentence-effect">
        {needsChoice && !isUnderstood ? (
          <>
            <p className="cc-sentence-help">
              {t(
                clause.similar.length > 0
                  ? "customCards.editor.clause.similarHelp"
                  : "customCards.editor.clause.noneHelp",
              )}
            </p>
            <OfficialWordings
              sentence={clause.text}
              wordings={clause.similar}
              isDisabled={isStale}
              onOpenCard={onOpenCard}
              onUse={onUseWording}
            />
          </>
        ) : null}
        {children}
        {needsChoice ? (
          <small>{t(hasScript ? "customCards.editor.clause.skipHelp" : "customCards.editor.clause.leaveHelp")}</small>
        ) : null}
      </div>
    </li>
  );
}
