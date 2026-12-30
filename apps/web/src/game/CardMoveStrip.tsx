import type { CSSProperties } from "react";
import { CardMini } from "@/design/cards";
import { DESKTOP_NOTICE_QUERY, useMediaQuery } from "@/design/useMediaQuery";
import { CardLink, useCardOpener } from "@/game/cardLinks";
import { ReadingBar } from "@/game/ReadingBar";
import { useNoticeSize } from "@/game/noticeSize/useNoticeSize";
import type { SidePanel } from "@/game/sidePanels";
import { useWatchedPlayers } from "@/game/watchedPlayers/useWatchedPlayers";
import { useTranslation } from "@/i18n";
import type { TranslationKey } from "@/i18n/translationTypes";

const STRIP_CARD_WIDTH = 30;
const STRIP_CARD_WIDTH_DESKTOP = 58;
const LAST_STAGGERED_CARD = 5;

const TONE_BY_TITLE_KEY: Partial<Record<TranslationKey, "deletion" | "trash" | "gain">> = {
  "notice.deletion": "deletion",
  "panel.deletedCards": "deletion",
  "panel.discardedCards": "trash",
  "panel.trashedCards": "trash",
  "panel.trashedDigivolutionCards": "trash",
  "panel.strippedTopCards": "trash",
  "panel.deDigivolvedCards": "trash",
  "panel.cardsAddedToHand": "gain",
};

type CardMoveStripProps = {
  panel: SidePanel;
  remainingMs: number;
  onDismiss: (id: string) => void;
};

export function CardMoveStrip({ panel, remainingMs, onDismiss }: CardMoveStripProps) {
  const { t } = useTranslation();
  const watchedPlayers = useWatchedPlayers();
  const openCard = useCardOpener();
  const { scale } = useNoticeSize();
  const title = t(panel.titleKey);
  const desktop = useMediaQuery(DESKTOP_NOTICE_QUERY);
  const cardWidth = Math.round((desktop ? STRIP_CARD_WIDTH_DESKTOP : STRIP_CARD_WIDTH) * scale);
  const [firstCard] = panel.cards;
  const isSingleCard = panel.cards.length === 1;
  return (
    <section
      className="card-move-strip"
      data-side={panel.side}
      data-tone={TONE_BY_TITLE_KEY[panel.titleKey]}
      data-testid="side-panel"
    >
      <div
        className="card-move-strip__fan"
        style={{ "--strip-card-w": `${cardWidth}px`, "--strip-card-count": panel.cards.length } as CSSProperties}
        aria-hidden="true"
      >
        {panel.cards.map((card, index) => (
          <span
            className="card-move-strip__art"
            key={card.badge}
            style={{ "--strip-card-order": Math.min(index, LAST_STAGGERED_CARD) } as CSSProperties}
          >
            <CardMini
              cardId={card.cardId}
              artId={card.artId}
              width={cardWidth}
              onClick={openCard ? () => openCard(card.cardId, card.artId) : undefined}
            />
          </span>
        ))}
      </div>
      <div className="card-move-strip__copy">
        <h3 className="card-move-strip__title">{title}</h3>
        <span className="card-move-strip__owner">
          {watchedPlayers?.[panel.side] ?? t(panel.side === "you" ? "panel.yours" : "panel.opponents")}
        </span>
        {isSingleCard && firstCard ? (
          <CardLink cardId={firstCard.cardId} artId={firstCard.artId} className="card-move-strip__name" />
        ) : (
          <>
            <span className="card-move-strip__count">{t("common.cards", { count: panel.cards.length })}</span>
            <ol className="card-move-strip__names">
              {panel.cards.map((card) => (
                <li key={card.badge}>
                  <CardLink cardId={card.cardId} artId={card.artId} className="card-move-strip__hidden-name" />
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      <button
        className="card-move-strip__close"
        type="button"
        aria-label={t("panel.dismiss", { title })}
        onClick={() => onDismiss(panel.id)}
      >
        <span aria-hidden="true">×</span>
      </button>
      <ReadingBar className="card-move-strip__life" remainingMs={remainingMs} />
    </section>
  );
}
