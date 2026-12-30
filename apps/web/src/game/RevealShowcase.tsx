import { useEffect, useState } from "react";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { CardZoomPreview } from "@/design/CardZoomPreview";
import { useBoardHoverZoom } from "@/game/piece/useBoardHoverZoom";
import type { RevealPreview } from "@/game/useLingeringRevealPreview";
/* The row of cards an opponent's effect revealed, held centre-screen the way a played card
   is (ZoneShowcase). A deck card turned face-up never reaches the viewer's state, so this is
   the one place the viewer sees those cards before they move on. */

import { CardFull } from "../design/cards";
import { useTranslation, type Translate } from "../i18n";
import { useCardOpener } from "./cardLinks";
import type { RevealShowcase as RevealShowcaseModel, RevealShowcaseCard } from "./match/present/revealShowcases";

const REVEAL_CARD_WIDTH = 150;

type GetRevealCaptionParams = {
  t: Translate;
  took: boolean;
  source: string | undefined;
  playerName: string | undefined;
};

function getRevealCaption({ t, took, source, playerName }: GetRevealCaptionParams): string {
  if (playerName !== undefined) {
    const key = took ? "showcase.playerTook" : "showcase.playerRevealed";
    return source === undefined ? t(key, { player: playerName }) : t(`${key}With`, { player: playerName, source });
  }
  const key = took ? "showcase.opponentTook" : "showcase.opponentRevealed";
  return source === undefined ? t(key) : t(`${key}With`, { source });
}

export function RevealShowcase({
  showcase,
  playerName,
  cardDetailOpen = false,
  onHoldChange,
  onPreviewChange,
}: {
  showcase: RevealShowcaseModel;
  playerName?: string;
  cardDetailOpen?: boolean;
  onHoldChange?: (held: boolean) => void;
  onPreviewChange?: (preview: RevealPreview | null) => void;
}) {
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const openCard = useCardOpener();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [openedDetail, setOpenedDetail] = useState(false);
  const zoomPoint = useBoardHoverZoom(hoveredIndex === null ? null : `${showcase.key}:${hoveredIndex}`);
  const detailOpenFromRow = openedDetail && cardDetailOpen;
  const held = focused || detailOpenFromRow;

  useEffect(() => {
    if (!cardDetailOpen) setOpenedDetail(false);
  }, [cardDetailOpen]);

  useEffect(() => {
    onHoldChange?.(held);
  }, [held, onHoldChange]);

  useEffect(() => () => onHoldChange?.(false), [onHoldChange]);

  const previewCard = hoveredIndex === null ? undefined : showcase.cards[hoveredIndex];
  useEffect(() => {
    onPreviewChange?.(
      previewCard && zoomPoint
        ? { cardId: previewCard.cardId, artId: previewCard.artId, x: zoomPoint.x, y: zoomPoint.y }
        : null,
    );
  }, [previewCard, zoomPoint, onPreviewChange]);

  const source = showcase.sourceCardId === undefined ? undefined : getCardName(showcase.sourceCardId);
  const hasPlacedCard = showcase.cards.some((card) => card.underTamer || card.placedUnder);
  const caption = getRevealCaption({
    t,
    took: Boolean(showcase.outcome) && !hasPlacedCard,
    source,
    playerName,
  });
  function getOutcomeLabel(card: RevealShowcaseCard) {
    if (!showcase.outcome) {
      return undefined;
    }
    if (card.underTamer) {
      return t("showcase.underTamer");
    }
    if (card.placedUnder) {
      return t("showcase.placedUnder");
    }
    return t(card.taken ? "showcase.addedToHand" : "showcase.notTaken");
  }
  const open = (card: RevealShowcaseCard) => {
    if (!openCard) return;
    setHoveredIndex(null);
    setOpenedDetail(true);
    openCard(card.cardId, card.artId);
  };
  return (
    <div
      className="battle-showcase battle-showcase--reveal"
      data-outcome={showcase.outcome || undefined}
      data-held={held || undefined}
      data-testid="reveal-showcase"
      role="status"
    >
      <figure className="battle-showcase__frame">
        <ol className="battle-showcase__row">
          {showcase.cards.map((card, index) => {
            const outcomeLabel = getOutcomeLabel(card);
            const name = getCardName(card.cardId);
            return (
              <li
                key={`${index}-${card.cardId}`}
                className="battle-showcase__art"
                data-taken={showcase.outcome ? Boolean(card.taken) : undefined}
              >
                <button
                  type="button"
                  className="battle-showcase__card"
                  aria-label={outcomeLabel ? `${name}: ${outcomeLabel}` : name}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setHoveredIndex(index);
                  }}
                  onPointerMove={(event) => {
                    if (event.pointerType === "mouse") setHoveredIndex(index);
                  }}
                  onPointerLeave={() => setHoveredIndex((current) => (current === index ? null : current))}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  onClick={() => open(card)}
                >
                  <CardFull cardId={card.cardId} artId={card.artId} width={REVEAL_CARD_WIDTH} zoomOnHover={false} />
                </button>
                {outcomeLabel ? (
                  <span className="battle-showcase__outcome" aria-hidden="true">
                    {outcomeLabel}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
        <figcaption className="battle-showcase__caption">{caption}</figcaption>
      </figure>
      {previewCard && zoomPoint ? (
        <CardZoomPreview
          cardId={previewCard.cardId}
          artId={previewCard.artId}
          x={zoomPoint.x}
          y={zoomPoint.y}
          fallbackIndex={0}
        />
      ) : null}
    </div>
  );
}
