import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = { cardIds: readonly string[]; onOpenCard: (cardId: string) => void };

const SHOWN_CARDS_MAX = 3;

export function OfficialCardChips({ cardIds, onOpenCard }: Props) {
  const { t } = useTranslation();
  return cardIds.length === 0 ? null : (
    <span className="cc-clause-cards">
      <span>{t("customCards.editor.clause.from")}</span>
      {cardIds.slice(0, SHOWN_CARDS_MAX).map((cardId) => (
        <button
          key={cardId}
          type="button"
          aria-label={t("customCards.editor.clause.openCard", { card: cardId })}
          onClick={() => onOpenCard(cardId)}
        >
          {cardId}
        </button>
      ))}
    </span>
  );
}
