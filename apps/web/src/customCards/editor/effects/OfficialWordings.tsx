import type { SimilarOfficialClause } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { compareWording } from "@/customCards/editor/effects/compareWording";
import { OfficialCardChips } from "@/customCards/editor/effects/OfficialCardChips";
import { WordChange } from "@/customCards/editor/effects/WordChange";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  sentence: string;
  wordings: readonly SimilarOfficialClause[];
  isDisabled: boolean;
  onOpenCard: (cardId: string) => void;
  onUse: (wording: string) => void;
  onStart?: (script: string) => void;
};

export function OfficialWordings({ sentence, wordings, isDisabled, onOpenCard, onUse, onStart }: Props) {
  const { t } = useTranslation();
  function renderPiece({ text, change }: { text: string; change: WordChange }) {
    if (change === WordChange.KEPT.value) {
      return text;
    }
    const isAdded = change === WordChange.ADDED.value;
    const Change = isAdded ? "ins" : "del";
    return (
      <Change>
        <span aria-hidden="true">{isAdded ? "+ " : "− "}</span>
        <span className="aegis-sr-only">
          {t(isAdded ? "customCards.editor.clause.added" : "customCards.editor.clause.dropped")}{" "}
        </span>
        <span>{text}</span>
      </Change>
    );
  }
  return wordings.length === 0 ? null : (
    <ul className="cc-wordings" aria-label={t("customCards.editor.clause.wordings")}>
      {wordings.map(({ text, cardIds, script }) => (
        <li key={text}>
          <div>
            <p>
              {compareWording({ sentence, wording: text }).map((piece, index) => (
                <span key={index}>
                  {index > 0 ? " " : null}
                  {renderPiece(piece)}
                </span>
              ))}
            </p>
            <OfficialCardChips cardIds={cardIds} onOpenCard={onOpenCard} />
          </div>
          <div className="cc-wording-actions">
            <Button
              variant="secondary"
              size="sm"
              disabled={isDisabled}
              aria-label={t("customCards.editor.clause.useNamed", { wording: text })}
              onClick={() => onUse(text)}
            >
              {t("customCards.editor.clause.use")}
            </Button>
            {onStart && script !== undefined ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={isDisabled}
                aria-label={t("customCards.editor.clause.startNamed", { wording: text })}
                onClick={() => onStart(script)}
              >
                {t("customCards.editor.clause.start")}
              </Button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
