import type { SuggestedClause } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { ClauseRow } from "@/customCards/editor/effects/ClauseRow";
import { EffectText } from "@/game/EffectText";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  text: string;
  clauses: readonly SuggestedClause[];
  isStale: boolean;
  onOpenCard: (cardId: string) => void;
  onReplaceClause: (change: { clause: string; occurrence: number; wording: string }) => void;
};

export function PrintedSection({ text, clauses, isStale, onOpenCard, onReplaceClause }: Props) {
  const { t } = useTranslation();
  if (text.trim() === "") {
    return <p className="cc-section-empty">{t("customCards.editor.effects.noPrintedText")}</p>;
  }
  if (clauses.length === 0) {
    return (
      <p className="cc-printed-text">
        <EffectText text={text} />
      </p>
    );
  }
  return (
    <ol className="cc-clauses" data-stale={isStale || undefined} aria-busy={isStale}>
      {clauses.map((clause, index) => (
        <ClauseRow
          key={`${index}:${clause.text}`}
          clause={clause}
          isStale={isStale}
          onOpenCard={onOpenCard}
          onUseWording={(wording) =>
            onReplaceClause({
              clause: clause.text,
              occurrence: clauses.slice(0, index).filter((earlier) => earlier.text === clause.text).length,
              wording,
            })
          }
        />
      ))}
    </ol>
  );
}
