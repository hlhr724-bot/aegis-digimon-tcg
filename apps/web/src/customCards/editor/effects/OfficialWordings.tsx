import type { SimilarOfficialClause } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { markWordDifferences } from "@/customCards/editor/effects/markWordDifferences";
import { OfficialCardChips } from "@/customCards/editor/effects/OfficialCardChips";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  sentence: string;
  wordings: readonly SimilarOfficialClause[];
  isDisabled: boolean;
  onOpenCard: (cardId: string) => void;
  onUse: (wording: string) => void;
};

export function OfficialWordings({ sentence, wordings, isDisabled, onOpenCard, onUse }: Props) {
  const { t } = useTranslation();
  return wordings.length === 0 ? null : (
    <ul className="cc-wordings" aria-label={t("customCards.editor.clause.wordings")}>
      {wordings.map(({ text, cardIds }) => (
        <li key={text}>
          <div>
            <p>
              {markWordDifferences({ sentence, wording: text }).map((piece, index) => (
                <span key={index}>
                  {index > 0 ? " " : null}
                  {piece.isDifferent ? <mark>{piece.text}</mark> : piece.text}
                </span>
              ))}
            </p>
            <OfficialCardChips cardIds={cardIds} onOpenCard={onOpenCard} />
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={isDisabled}
            aria-label={t("customCards.editor.clause.useNamed", { wording: text })}
            onClick={() => onUse(text)}
          >
            {t("customCards.editor.clause.use")}
          </Button>
        </li>
      ))}
    </ul>
  );
}
