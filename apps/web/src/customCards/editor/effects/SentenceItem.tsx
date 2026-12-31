import { readPrintedTiming } from "@aegis/shared/customCards/readPrintedTiming";
import { useId, useRef, useState, type ReactNode } from "react";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { canWriteAsJson } from "@/customCards/editor/effects/canWriteAsJson";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";
import { isSentenceCovered } from "@/customCards/editor/effects/isSentenceCovered";
import { MissingDigivolutionCost } from "@/customCards/editor/effects/MissingDigivolutionCost";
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
  unreadText?: string;
  unreadTextKey: TranslationKey;
  hasOtherSentences: boolean;
  syncLabel?: TranslationKey;
  isStale: boolean;
  isKeptManual: boolean;
  onOpenCard: (cardId: string) => void;
  onUseWording: (wording: string) => void;
  onEditSentence: () => void;
  onWriteJson: () => void;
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
    if (clause.digivolutionCostRange) {
      return "customCards.editor.evo.add";
    }
    return isUnderstood || readPrintedTiming(clause.text)
      ? "customCards.editor.clause.noEffect"
      : "customCards.editor.clause.none";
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
  unreadText,
  unreadTextKey,
  hasOtherSentences,
  syncLabel,
  isStale,
  isKeptManual,
  onOpenCard,
  onUseWording,
  onEditSentence,
  onWriteJson,
  onRemoveSentence,
  onStartFrom,
  children,
}: Props) {
  const { t } = useTranslation();
  const isWide = useMediaQuery("(width >= 960px)");
  const bodyId = useId();
  const editId = useId();
  const printedId = useId();
  const jsonHintId = useId();
  const itemRef = useRef<HTMLLIElement>(null);
  const [isRefused, setIsRefused] = useState(false);
  const [showsWordings, setShowsWordings] = useState(false);
  const { clause, isUnderstood, isUnfinished } = row;
  const isUnread = unreadText !== undefined;
  const text = unreadText ?? clause.text;
  const isCovered = isSentenceCovered(row);
  const [isExpanded, setIsExpanded] = useState(!isCovered);
  const isCollapsible = isCovered && hasOtherSentences && !isWide;
  const isOpen = !isUnread && (isExpanded || !isCollapsible);
  const needsChoice = !isCovered && !isUnfinished && !isKeptManual;
  const reviewPrint = syncLabel === "customCards.editor.sync.check";
  const ReadStateIcon = isCovered && !reviewPrint ? Icons.CircleCheck : Icons.CircleAlert;
  const StateIcon = isUnread ? Icons.Clock : ReadStateIcon;
  const readStateKey = (isCovered && syncLabel) || (isOpen ? getStateKey(row) : getShortStateKey(row));
  const state = (
    <span className="cc-clause-state" data-review={reviewPrint || undefined} aria-live="polite">
      <StateIcon size={16} />
      <span>{t(isUnread ? unreadTextKey : readStateKey)}</span>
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
    <li
      ref={itemRef}
      id={id}
      className="cc-sentence"
      data-covered={(isCovered && !isUnread) || undefined}
      tabIndex={-1}
    >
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
            <span id={printedId} className="cc-sentence-words">
              {text}
            </span>
            <Icons.ChevronDown size={18} />
          </button>
        ) : (
          <>
            <label className="cc-sentence-text" id={printedId} htmlFor={editId}>
              <EffectText text={text} />
            </label>
            {state}
          </>
        )}
        {isOpen ? <OfficialCardChips cardIds={clause.cardIds} onOpenCard={onOpenCard} /> : null}
        <div className="cc-sentence-actions">
          <Button
            id={editId}
            className="cc-edit-sentence"
            variant="ghost"
            size="sm"
            icon={Icons.Pencil}
            disabled={isStale}
            aria-label={t("customCards.editor.clause.edit")}
            aria-describedby={printedId}
            aria-haspopup="dialog"
            onClick={onEditSentence}
          >
            {t("customCards.editor.clause.edit")}
          </Button>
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
      </div>
      {isOpen ? (
        <div id={bodyId} className="cc-sentence-effect">
          {needsChoice && !isUnderstood && clause.digivolutionCostRange ? (
            <MissingDigivolutionCost
              key={clause.text}
              text={clause.text}
              range={clause.digivolutionCostRange}
              disabled={isStale}
              onUse={onUseWording}
            />
          ) : null}
          {children}
          {needsChoice && !isUnderstood && clause.similar.length > 0 && !clause.digivolutionCostRange ? (
            <div className="cc-wording-options">
              <button type="button" aria-expanded={showsWordings} onClick={() => setShowsWordings(!showsWordings)}>
                <Icons.ChevronDown size={16} />
                {t("customCards.editor.clause.wordings")} ({clause.similar.length})
              </button>
              {showsWordings ? (
                <>
                  <div className="cc-sentence-help">
                    <small>{t("customCards.editor.clause.differenceHelp")}</small>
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
            </div>
          ) : null}
          {needsChoice && canWriteAsJson(row) ? (
            <div className="cc-json-hint">
              <small id={jsonHintId}>{t("customCards.editor.json.hint")}</small>
              <Button
                variant="secondary"
                size="sm"
                icon={Icons.Pencil}
                aria-describedby={`${jsonHintId} ${printedId}`}
                onClick={onWriteJson}
              >
                {t("customCards.editor.json.write")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
