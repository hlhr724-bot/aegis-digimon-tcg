import { useId, useRef, useState, type ReactNode } from "react";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";
import { OfficialCardChips } from "@/customCards/editor/effects/OfficialCardChips";
import { OfficialWordings } from "@/customCards/editor/effects/OfficialWordings";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useMediaQuery } from "@/design/useMediaQuery";
import { EffectText } from "@/game/EffectText";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  id: string;
  row: SentenceRow;
  isStale: boolean;
  isKeptManual: boolean;
  onOpenCard: (cardId: string) => void;
  onUseWording: (wording: string) => void;
  onRemoveSentence?: () => void;
  onStartFrom?: (officialScript: string) => boolean;
  children: ReactNode;
};

function getStateKey(row: SentenceRow): TranslationKey {
  const { clause, isUnderstood, isUnfinished } = row;
  if (isUnfinished) {
    return "customCards.editor.clause.unfinished";
  }
  if (row.isPrintedOnly) {
    return "customCards.editor.printedOnly.state";
  }
  if (!isSentenceCovered(row)) {
    return isUnderstood ? "customCards.editor.clause.noEffect" : "customCards.editor.clause.none";
  }
  if (!isUnderstood) {
    return "customCards.editor.clause.built";
  }
  if (clause.match === CustomClauseMatch.COMBINED.value) {
    return clause.cardIds.length > 0 ? "customCards.editor.clause.combined" : "customCards.editor.clause.exact";
  }
  return clause.match === CustomClauseMatch.ADAPTED.value
    ? "customCards.editor.clause.adapted"
    : "customCards.editor.clause.exact";
}

function getShortStateKey(row: SentenceRow): TranslationKey {
  if (row.isPrintedOnly) {
    return getStateKey(row);
  }
  return row.isUnderstood ? "customCards.editor.clause.exact" : "customCards.editor.clause.builtShort";
}

export function SentenceItem({
  id,
  row,
  isStale,
  isKeptManual,
  onOpenCard,
  onUseWording,
  onRemoveSentence,
  onStartFrom,
  children,
}: Props) {
  const { t } = useTranslation();
  const isWide = useMediaQuery("(width >= 960px)");
  const bodyId = useId();
  const itemRef = useRef<HTMLLIElement>(null);
  const [isRefused, setIsRefused] = useState(false);
  const { clause, isUnderstood, isUnfinished } = row;
  const isCovered = isSentenceCovered(row);
  const [isExpanded, setIsExpanded] = useState(!isCovered);
  const isCollapsible = isCovered && !isWide;
  const isOpen = isExpanded || !isCollapsible;
  const needsChoice = !isCovered && !isUnfinished && !isKeptManual;
  const StateIcon = isCovered ? Icons.CircleCheck : Icons.CircleAlert;
  const shortStateKey = getShortStateKey(row);
  const state = (
    <span className="cc-clause-state">
      <StateIcon size={16} />
      <span>{t(isOpen ? getStateKey(row) : shortStateKey)}</span>
    </span>
  );

  function startFrom(officialScript: string) {
    const isStarted = onStartFrom?.(officialScript) === true;
    setIsRefused(!isStarted);
    if (isStarted) {
      itemRef.current?.focus({ preventScroll: true });
    }
  }

  return (
    <li ref={itemRef} id={id} className="cc-sentence" data-covered={isCovered || undefined} tabIndex={-1}>
      <div className="cc-sentence-printed">
        {isCollapsible ? (
          <button
            type="button"
            className="cc-sentence-toggle"
            aria-expanded={isOpen}
            aria-controls={isOpen ? bodyId : undefined}
            onClick={() => setIsExpanded(!isOpen)}
          >
            {state}
            <span className="cc-sentence-words">{clause.text}</span>
            <Icons.ChevronDown size={18} />
          </button>
        ) : (
          <>
            <p>
              <EffectText text={clause.text} />
            </p>
            {state}
          </>
        )}
        {isOpen ? <OfficialCardChips cardIds={clause.cardIds} onOpenCard={onOpenCard} /> : null}
        {isOpen && onRemoveSentence ? (
          <Button
            className="cc-remove-sentence"
            variant="ghost"
            size="sm"
            icon={Icons.Trash}
            disabled={isStale}
            onClick={onRemoveSentence}
          >
            {t("customCards.editor.clause.remove")}
          </Button>
        ) : null}
      </div>
      {isOpen ? (
        <div id={bodyId} className="cc-sentence-effect">
          {needsChoice && !isUnderstood ? (
            <>
              <div className="cc-sentence-help">
                <p>
                  {t(
                    clause.similar.length > 0
                      ? "customCards.editor.clause.similarHelp"
                      : "customCards.editor.clause.noneHelp",
                  )}
                </p>
                {clause.similar.length > 0 ? <small>{t("customCards.editor.clause.differenceHelp")}</small> : null}
                {onStartFrom && clause.similar.some(({ script }) => script !== undefined) ? (
                  <small>{t("customCards.editor.clause.startHelp")}</small>
                ) : null}
              </div>
              <OfficialWordings
                sentence={clause.text}
                wordings={clause.similar}
                isDisabled={isStale}
                onOpenCard={onOpenCard}
                onUse={onUseWording}
                onStart={onStartFrom && startFrom}
              />
              {isRefused ? <Alert tone="danger">{t("customCards.editor.effect.refused")}</Alert> : null}
            </>
          ) : null}
          {children}
        </div>
      ) : null}
    </li>
  );
}
